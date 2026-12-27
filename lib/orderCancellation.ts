import {
  ContractVersionStatus,
  JobStatus,
  MatchAttemptStatus,
  OrderKind,
  OrderStatus,
  type OrderPhase,
  type Prisma,
} from '@prisma/client';
import prisma from './db.js';
import { cancelDeliveryOfOrder } from './delivery/orderCancelled.js';
import { closeTimeProposal, hasWorkStarted } from './orderJob.js';
import { phaseFromStatus } from './orderPhase.js';

export type CancelledBy = 'customer' | 'business' | 'support';

export class OrderCancellationConflict extends Error {}

/** The order may not be cancelled. `status` and `body` are the answer to the caller. */
export class CancellationRefusedError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: { code: string; error: string },
  ) {
    super(body.error);
  }
}

const WORK_STARTED = () =>
  new CancellationRefusedError(409, {
    code: 'WORK_STARTED',
    error: 'The work has already started, so this booking can no longer be cancelled.',
  });

const CONFIRMED: readonly OrderStatus[] = [OrderStatus.contracted, OrderStatus.paid];
const BEFORE_CONFIRMATION: readonly OrderStatus[] = [
  OrderStatus.submitted,
  OrderStatus.matching,
  OrderStatus.matched,
];

/**
 * Both sides may cancel until the work starts. Before the customer confirms there is
 * no booking yet: a business declines, which leaves the request open for others.
 * A custom bundle is sent to one business only, so that business may cancel it.
 */
export function assertMayCancel(
  by: 'customer' | 'business',
  order: { status: OrderStatus; orderKind: OrderKind },
): void {
  if (hasWorkStarted(order.status)) throw WORK_STARTED();
  if (CONFIRMED.includes(order.status)) return;
  if (by === 'customer' && order.status === OrderStatus.draft) return;
  if (BEFORE_CONFIRMATION.includes(order.status)) {
    if (by === 'customer' || order.orderKind === OrderKind.custom_bundle) return;
    throw new CancellationRefusedError(409, {
      code: 'BOOKING_NOT_CONFIRMED',
      error: 'The customer has not confirmed this booking yet. Decline the invitation instead.',
    });
  }
  throw new CancellationRefusedError(400, {
    code: 'ORDER_STATE',
    error: 'Order cannot be cancelled in its current state',
  });
}

/** One at a time per order: looking for another business, or cancelling. */
export const orderSearchLockKey = (orderId: string): string => JSON.stringify(['order-search', orderId]);

/** Nobody can approve or rely on what the business wrote; the next business starts with its own draft. */
export async function closeContracts(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
  await tx.contractVersion.updateMany({
    where: {
      contract: { orderId },
      status: { in: [ContractVersionStatus.draft, ContractVersionStatus.sent, ContractVersionStatus.approved] },
    },
    data: { status: ContractVersionStatus.superseded },
  });
  await tx.orderContract.updateMany({ where: { orderId }, data: { currentVersionId: null } });
}

/**
 * Cancels the order as it was read: a start, a confirmation or another cancellation in
 * the meantime wins, and nothing is saved here. It closes what was still open. Stock is
 * used at the start of the work, so there is none to return.
 */
export async function cancelOrder(
  tx: Prisma.TransactionClient,
  order: {
    id: string;
    status: OrderStatus;
    phase: OrderPhase | null;
    matchedProviderId: string | null;
    matchedWorkspaceId: string | null;
  },
  { actorId, by, reason, now }: { actorId: string; by: 'customer' | 'business'; reason: string; now: Date },
): Promise<{ waitingWorkspaceIds: string[] }> {
  // Does not wait for a search: a waiting request would hold a connection that the search needs.
  const [lock] = await tx.$queryRaw<Array<{ free: boolean }>>`
    SELECT pg_try_advisory_xact_lock(hashtextextended(${orderSearchLockKey(order.id)}, 0)) AS free`;
  if (!lock?.free) throw new OrderCancellationConflict();
  const claimed = await tx.order.updateMany({
    where: {
      id: order.id,
      status: order.status,
      matchedProviderId: order.matchedProviderId,
      matchedWorkspaceId: order.matchedWorkspaceId,
    },
    data: {
      status: OrderStatus.cancelled,
      phase: phaseFromStatus(OrderStatus.cancelled, order.phase),
      cancelReason: reason,
      cancelledAt: now,
      matchingExpiresAt: null,
    },
  });
  if (claimed.count !== 1) throw new OrderCancellationConflict();

  // An order can stand in an earlier CRM stage although its work has started.
  const job = await tx.jobRecord.findUnique({ where: { orderId: order.id }, select: { actualStartAt: true } });
  if (job?.actualStartAt) throw WORK_STARTED();
  await tx.jobRecord.updateMany({ where: { orderId: order.id }, data: { status: JobStatus.cancelled } });

  const waiting = await tx.offerMatchAttempt.findMany({
    where: { offerId: order.id, status: MatchAttemptStatus.accepted },
    select: { workspaceId: true },
    distinct: ['workspaceId'],
  });
  await tx.offerMatchAttempt.updateMany({
    where: {
      offerId: order.id,
      status: { in: [MatchAttemptStatus.invited, MatchAttemptStatus.accepted, MatchAttemptStatus.matched] },
    },
    data: { status: MatchAttemptStatus.superseded, supersededAt: now },
  });
  await closeContracts(tx, order.id);
  await closeTimeProposal(tx, order.id);
  if (!(await cancelDeliveryOfOrder(tx, order.id, actorId, now))) throw new OrderCancellationConflict();
  // Time kept free for a member of the team. What a driver has already picked up keeps its time.
  await tx.staffSlotBlock.deleteMany({ where: { orderId: order.id, deliveryAssignment: null } });
  await tx.orderSession.updateMany({
    where: { orderId: order.id, status: 'scheduled' },
    data: { status: 'cancelled', cancelledAt: now, cancelReason: reason },
  });

  await tx.auditLog.create({
    data: {
      actorId,
      action: 'ORDER_CANCELLED',
      resourceType: 'order',
      resourceId: order.id,
      metadata: { reason, previousStatus: order.status, cancelledBy: by } as Prisma.InputJsonValue,
    },
  });
  return { waitingWorkspaceIds: waiting.map(({ workspaceId }) => workspaceId) };
}

/** Which side cancelled, from the audit log. Entries without a side are from when only customers could cancel. */
export async function cancelledByOf(orderIds: string[]): Promise<Map<string, CancelledBy>> {
  if (orderIds.length === 0) return new Map();
  const entries = await prisma.auditLog.findMany({
    where: {
      resourceType: 'order',
      resourceId: { in: orderIds },
      action: { in: ['ORDER_CANCELLED', 'ADMIN_CANCELLED_ORDER'] },
    },
    select: { resourceId: true, action: true, metadata: true },
  });
  return new Map(entries.map((entry) => {
    if (entry.action === 'ADMIN_CANCELLED_ORDER') return [entry.resourceId, 'support'];
    const by = (entry.metadata as { cancelledBy?: unknown } | null)?.cancelledBy;
    return [entry.resourceId, by === 'business' ? 'business' : 'customer'];
  }));
}
