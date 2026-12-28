import { BookingSide, BookingTimeProposalStatus, OrderStatus, Prisma, type Order } from '@prisma/client';
import { assertProviderHasRoom, lockProviderCalendar } from './bookingCapacity.js';
import prisma from './db.js';
import { lockStaffTime } from './staffTime.js';
import { hasWorkStarted, STARTABLE_STATUSES } from './orderJob.js';

/** The time may not be changed. `status` and `body` are the answer to the caller. */
export class TimeChangeRefusedError extends Error {
  constructor(
    public readonly body: { code: string; error: string },
    public readonly status = 409,
  ) {
    super(body.error);
  }
}

const REFUSALS = {
  ORDER_CHANGED: 'The order changed in the meantime. Reload it and try again.',
  WORK_STARTED: 'The work has already started, so its time can no longer be changed.',
  BOOKING_NOT_CONFIRMED: 'Only the time of a confirmed booking can be changed.',
  PROPOSAL_OPEN: 'Another time is already proposed for this booking. Answer or withdraw it first.',
  PROPOSAL_CLOSED: 'This proposal is no longer open. Reload the order.',
  NOT_YOUR_ANSWER: 'Only the other side can accept or decline this time, and only the side that proposed it can withdraw it.',
  TIME_PASSED: 'The proposed time has passed. Propose another one.',
  TOO_FAR: 'Choose a time within the next year.',
  TOO_MANY_PROPOSALS: 'You have proposed several times for this booking today. Talk to the other side in the chat, or try again tomorrow.',
  SAME_TIME: 'This is already the time of the booking. Choose another one.',
} as const;

const DAY = 24 * 60 * 60 * 1000;
/** Each proposal sends a notice to the other side. */
const PROPOSALS_A_DAY = 5;

const refuse = (code: keyof typeof REFUSALS, status?: number) =>
  new TimeChangeRefusedError({ code, error: REFUSALS[code] }, status);

export type TimeChangeOrder = Pick<Order,
  | 'id' | 'status' | 'scheduledAt' | 'scheduleFlexibility' | 'overallStartAt' | 'overallEndAt'
  | 'matchedProviderId' | 'matchedWorkspaceId' | 'matchedPackageId'>;

type Actor = { userId: string; side: BookingSide };

function assertTimeCanChange(order: TimeChangeOrder): void {
  if (hasWorkStarted(order.status)) throw refuse('WORK_STARTED');
  if (!STARTABLE_STATUSES.includes(order.status)) throw refuse('BOOKING_NOT_CONFIRMED');
}

/**
 * Changes the order as it was read. A cancellation and a start change it in the same way,
 * so only one of them wins; whoever comes later finds the proposal open or closed for good.
 */
async function claimOrder(
  tx: Prisma.TransactionClient,
  order: TimeChangeOrder,
  data: Prisma.OrderUncheckedUpdateManyInput,
): Promise<void> {
  const claimed = await tx.order.updateMany({
    where: {
      id: order.id,
      status: order.status,
      scheduledAt: order.scheduledAt,
      matchedProviderId: order.matchedProviderId,
      matchedWorkspaceId: order.matchedWorkspaceId,
    },
    data,
  });
  if (claimed.count !== 1) throw refuse('ORDER_CHANGED');
  // An order can stand in an earlier CRM stage although its work has started.
  const job = await tx.jobRecord.findUnique({ where: { orderId: order.id }, select: { actualStartAt: true } });
  if (job?.actualStartAt) throw refuse('WORK_STARTED');
}

async function record(
  tx: Prisma.TransactionClient,
  orderId: string,
  { userId, side }: Actor,
  action: string,
  metadata: Prisma.InputJsonObject,
): Promise<void> {
  await tx.auditLog.create({
    data: { actorId: userId, action, resourceType: 'order', resourceId: orderId, metadata: { ...metadata, side } },
  });
}

/** One side proposes another time. The booking keeps its time until the other side accepts. */
export async function proposeTime(order: TimeChangeOrder, actor: Actor, startAt: Date): Promise<void> {
  assertTimeCanChange(order);
  const now = new Date();
  if (startAt <= now) throw refuse('TIME_PASSED', 400);
  if (startAt.getTime() > now.getTime() + 366 * DAY) throw refuse('TOO_FAR', 400);
  if (order.scheduledAt?.getTime() === startAt.getTime()) throw refuse('SAME_TIME', 400);
  try {
    await prisma.$transaction(async (tx) => {
      await claimOrder(tx, order, { updatedAt: now });
      const today = await tx.bookingTimeProposal.count({
        where: { orderId: order.id, proposedBy: actor.side, createdAt: { gt: new Date(now.getTime() - DAY) } },
      });
      if (today >= PROPOSALS_A_DAY) throw refuse('TOO_MANY_PROPOSALS', 429);
      const { id: proposalId } = await tx.bookingTimeProposal.create({
        data: {
          orderId: order.id, proposedBy: actor.side, proposedById: actor.userId, startAt, previousStartAt: order.scheduledAt,
        },
      });
      await record(tx, order.id, actor, 'BOOKING_TIME_PROPOSED', { proposalId, startAt: startAt.toISOString() });
    });
  } catch (error) {
    // The database allows one open proposal per order.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw refuse('PROPOSAL_OPEN');
    throw error;
  }
}

async function endProposal(
  tx: Prisma.TransactionClient,
  proposalId: string,
  status: BookingTimeProposalStatus,
): Promise<void> {
  const ended = await tx.bookingTimeProposal.updateMany({
    where: { id: proposalId, status: BookingTimeProposalStatus.open },
    data: { status, endedAt: new Date() },
  });
  if (ended.count !== 1) throw refuse('PROPOSAL_CLOSED');
}

export type TimeAnswer = 'accept' | 'decline' | 'withdraw';
/** What the business has to look at again after a new time. */
export type TimeChangeResult = { planReleased: boolean; deliveryUnchanged: boolean };

export async function answerTimeProposal(
  order: TimeChangeOrder,
  actor: Actor,
  proposalId: string,
  answer: TimeAnswer,
): Promise<TimeChangeResult> {
  const proposal = await prisma.bookingTimeProposal.findFirst({ where: { id: proposalId, orderId: order.id } });
  if (!proposal) throw refuse('PROPOSAL_CLOSED', 404);
  if ((proposal.proposedBy === actor.side) !== (answer === 'withdraw')) throw refuse('NOT_YOUR_ANSWER', 403);
  if (proposal.status !== BookingTimeProposalStatus.open) throw refuse('PROPOSAL_CLOSED');
  const { startAt } = proposal;

  return prisma.$transaction(async (tx) => {
    let result: TimeChangeResult = { planReleased: false, deliveryUnchanged: false };
    if (answer === 'accept') {
      assertTimeCanChange(order);
      if (startAt <= new Date()) throw refuse('TIME_PASSED');
      result = await moveBooking(tx, order, startAt);
      await endProposal(tx, proposalId, BookingTimeProposalStatus.accepted);
    } else {
      await endProposal(tx, proposalId, answer === 'decline' ? BookingTimeProposalStatus.declined : BookingTimeProposalStatus.withdrawn);
    }
    const action = { accept: 'BOOKING_TIME_ACCEPTED', decline: 'BOOKING_TIME_DECLINED', withdraw: 'BOOKING_TIME_WITHDRAWN' }[answer];
    await record(tx, order.id, actor, action, { proposalId, startAt: startAt.toISOString(), ...result });
    return result;
  });
}

/** Moves the booking when there is room for it, with everything that is planned for it. */
async function moveBooking(tx: Prisma.TransactionClient, order: TimeChangeOrder, startAt: Date): Promise<TimeChangeResult> {
  const moved = { id: order.id, scheduledAt: startAt, scheduleFlexibility: 'specific' };
  if (order.matchedProviderId) await lockProviderCalendar(tx, moved, order.matchedProviderId);
  // Without an earlier fixed time nobody knows by how much the plan has to move; the
  // `scheduledAt` of a walk-in is only the moment it was made.
  const from = order.scheduleFlexibility === 'specific' ? order.scheduledAt : order.overallStartAt;
  const shift = from ? startAt.getTime() - from.getTime() : null;
  const later = (time: Date | null) => (time && shift !== null ? new Date(time.getTime() + shift) : null);

  await claimOrder(tx, order, {
    scheduledAt: startAt,
    scheduleFlexibility: moved.scheduleFlexibility,
    ...(order.overallStartAt ? { overallStartAt: startAt, overallEndAt: later(order.overallEndAt) } : {}),
  });
  if (order.matchedProviderId) {
    // Also for a package that is no longer offered: this booking stays valid.
    const pkg = order.matchedPackageId
      ? await tx.providerServicePackage.findUnique({ where: { id: order.matchedPackageId }, select: { maxDailyBookings: true, durationMinutes: true } })
      : null;
    await assertProviderHasRoom(tx, moved, order.matchedProviderId, pkg);
  }
  await tx.jobRecord.updateMany({ where: { orderId: order.id }, data: { scheduledStartAt: startAt } });

  for (const line of await tx.orderLineItem.findMany({ where: { orderId: order.id, scheduledStartAt: { not: null } } })) {
    await tx.orderLineItem.update({
      where: { id: line.id },
      data: { scheduledStartAt: later(line.scheduledStartAt), scheduledEndAt: later(line.scheduledEndAt) },
    });
  }
  const sessions = await tx.orderSession.findMany({
    where: { orderId: order.id, status: 'scheduled', scheduledAt: { not: null } },
  });
  for (const session of sessions) {
    await tx.orderSession.update({ where: { id: session.id }, data: { scheduledAt: later(session.scheduledAt) } });
  }
  const staffReleased = await moveStaffTime(tx, order.id, shift);
  // A driver was asked for a planned time of their own; only the business can plan it again.
  const deliveries = await tx.deliveryAssignment.count({
    where: { status: { in: ['offered', 'accepted'] }, plannedStartAt: { not: null }, fulfillment: { orderId: order.id } },
  });
  return {
    planReleased: staffReleased || (shift === null && sessions.length > 0),
    deliveryUnchanged: deliveries > 0,
  };
}

/** Reserved time of the team moves too, or is given back when that person is busy then. */
async function moveStaffTime(tx: Prisma.TransactionClient, orderId: string, shift: number | null): Promise<boolean> {
  const blocks = await tx.staffSlotBlock.findMany({
    where: { orderId, deliveryAssignment: null },
    orderBy: [{ staffId: 'asc' }, { startAt: 'asc' }],
  });
  const own = blocks.map(({ id }) => id);
  let released = false;
  for (const staffId of new Set(blocks.map((block) => block.staffId))) {
    // Two bookings of different providers can move the same person at the same moment.
    await lockStaffTime(tx, staffId);
  }
  for (const block of blocks) {
    const time = shift === null ? null : {
      startAt: new Date(block.startAt.getTime() + shift),
      endAt: new Date(block.endAt.getTime() + shift),
    };
    const busy = time && await tx.staffSlotBlock.findFirst({
      where: { staffId: block.staffId, id: { notIn: own }, startAt: { lt: time.endAt }, endAt: { gt: time.startAt } },
      select: { id: true },
    });
    if (time && !busy) {
      await tx.staffSlotBlock.update({ where: { id: block.id }, data: time });
    } else {
      await tx.staffSlotBlock.delete({ where: { id: block.id } });
      released = true;
    }
  }
  return released;
}

export type TimeProposalView = { id: string; status: BookingTimeProposalStatus; proposedBy: BookingSide; startAt: string };

/** The newest proposal of each booking whose work has not started; both sides see it. */
export async function newestTimeProposals(
  orders: Array<{ id: string; status: OrderStatus }>,
): Promise<Map<string, TimeProposalView>> {
  const ids = orders.filter(({ status }) => STARTABLE_STATUSES.includes(status)).map(({ id }) => id);
  if (ids.length === 0) return new Map();
  const rows = await prisma.bookingTimeProposal.findMany({
    where: { orderId: { in: ids } },
    orderBy: { createdAt: 'desc' },
    distinct: ['orderId'],
  });
  return new Map(rows.map(({ orderId, id, status, proposedBy, startAt }) =>
    [orderId, { id, status, proposedBy, startAt: startAt.toISOString() }]));
}
