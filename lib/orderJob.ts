import { BookingTimeProposalStatus, ContractVersionStatus, JobStatus, OrderStatus, type Prisma } from '@prisma/client';
import { deductBomInventory, type BomDeductionResult } from './orderBom.js';

/**
 * A booking is confirmed when the customer picks the business (`contracted`), and
 * work may start from there: payment is by agreement or in person. `paid` stays
 * for orders that were paid online.
 */
export const STARTABLE_STATUSES: readonly OrderStatus[] = [OrderStatus.contracted, OrderStatus.paid];

const STARTED_STATUSES: ReadonlySet<OrderStatus> = new Set([
  OrderStatus.in_progress,
  OrderStatus.completed,
  OrderStatus.disputed,
  OrderStatus.closed,
]);

export function hasWorkStarted(status: OrderStatus): boolean {
  return STARTED_STATUSES.has(status);
}

/** The work may not start. Thrown inside the transaction, so everything rolls back. */
export class JobStartRefusedError extends Error {
  constructor(
    public readonly code: 'CONTRACT_NOT_APPROVED' | 'INSUFFICIENT_STOCK',
    message: string,
    public readonly bomErrors?: BomDeductionResult['errors'],
  ) {
    super(message);
    this.name = 'JobStartRefusedError';
  }

  get body() {
    return { code: this.code, error: this.message, ...(this.bomErrors ? { bomErrors: this.bomErrors } : {}) };
  }
}

/** Audit entry of a customer who did not want the business that was found (`lib/matchRefusal.ts`). */
export const MATCH_REFUSED_ACTION = 'ORDER_CUSTOMER_REFUSED_MATCH';

/** Audit entry of a business that declined an invitation or a match. */
export const MATCH_DECLINED_ACTION = 'ORDER_PROVIDER_DECLINED';

/** Audit entry of an administrator who gave the order to another business (`lib/matching/orchestrator.ts`). */
export const MATCH_OVERRIDE_ACTION = 'ORDER_MATCH_OVERRIDE';

/** When the match with an earlier business ended, whoever ended it. What came before is not of the next business. */
export async function lastMatchEndedAt(tx: Prisma.TransactionClient, orderId: string): Promise<Date | null> {
  const ending = await tx.auditLog.findFirst({
    where: { resourceType: 'order', resourceId: orderId, action: { in: [MATCH_REFUSED_ACTION, MATCH_DECLINED_ACTION, MATCH_OVERRIDE_ACTION] } },
    orderBy: { timestamp: 'desc' },
    select: { timestamp: true },
  });
  return ending?.timestamp ?? null;
}

/** A contract is optional, but one that was sent needs the customer's approval. */
async function assertContractAllowsStart(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
  const all = await tx.contractVersion.findMany({
    where: { contract: { orderId } },
    select: { status: true, sentAt: true },
  });
  // What an earlier business sent does not bind the next one, whoever ended that match.
  const endedAt = all.length === 0 ? null : await lastMatchEndedAt(tx, orderId);
  const versions = endedAt ? all.filter(({ sentAt }) => sentAt === null || sentAt > endedAt) : all;
  const has = (status: ContractVersionStatus) => versions.some((version) => version.status === status);
  if (has(ContractVersionStatus.sent)) {
    throw new JobStartRefusedError(
      'CONTRACT_NOT_APPROVED',
      'The customer has not approved the contract yet. Work can start after the approval.',
    );
  }
  if (has(ContractVersionStatus.approved)) return;
  if (has(ContractVersionStatus.rejected)) {
    throw new JobStartRefusedError(
      'CONTRACT_NOT_APPROVED',
      'The customer declined the contract. Send a new version; work can start after the approval.',
    );
  }
  // Withdrawing a contract does not replace the customer's approval of it.
  if (versions.some((version) => version.sentAt !== null)) {
    throw new JobStartRefusedError(
      'CONTRACT_NOT_APPROVED',
      'The contract was withdrawn before the customer approved it. Send a new version; work can start after the approval.',
    );
  }
}

/**
 * A proposal for another time ends when the order is cancelled or the work starts, and
 * when a booking is confirmed: an older one can come from the business before this one.
 */
export async function closeTimeProposal(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
  await tx.bookingTimeProposal.updateMany({
    where: { orderId, status: BookingTimeProposalStatus.open },
    data: { status: BookingTimeProposalStatus.closed, endedAt: new Date() },
  });
}

/** A confirmed booking has a job that waits for its start. */
export async function scheduleJob(
  tx: Prisma.TransactionClient,
  order: { id: string; scheduledAt: Date | null },
): Promise<void> {
  const job = { status: JobStatus.scheduled, scheduledStartAt: order.scheduledAt };
  await tx.jobRecord.upsert({ where: { orderId: order.id }, create: { orderId: order.id, ...job }, update: job });
  await closeTimeProposal(tx, order.id);
}

/**
 * Everything that belongs to the start of the work. The caller moves the order to
 * its new status first, in the same transaction: that claim lets one request through.
 */
export async function startJob(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
  await assertContractAllowsStart(tx, orderId);
  await closeTimeProposal(tx, orderId);

  // An order can come back to an earlier CRM stage; its stock is used only once.
  const job = await tx.jobRecord.findUnique({ where: { orderId }, select: { actualStartAt: true } });
  if (!job?.actualStartAt) {
    const stock = await deductBomInventory(tx, orderId);
    if (stock.errors.length > 0) {
      throw new JobStartRefusedError(
        'INSUFFICIENT_STOCK',
        `Work cannot start, there is not enough stock of: ${stock.errors.map((line) => line.name).join(', ')}`,
        stock.errors,
      );
    }
  }

  const data = { status: 'in_progress' as const, actualStartAt: job?.actualStartAt ?? new Date() };
  await tx.jobRecord.upsert({ where: { orderId }, create: { orderId, ...data }, update: data });
}

export async function finishJob(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
  const data = { status: 'completed' as const, completedAt: new Date() };
  await tx.jobRecord.upsert({ where: { orderId }, create: { orderId, ...data }, update: data });
}
