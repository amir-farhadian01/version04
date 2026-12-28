import { OrderStatus, type Prisma } from '@prisma/client';

/**
 * Room of a business for one more booking at a fixed time. Every way a customer
 * books a business uses this rule. Only confirmed bookings take a time, so two customers
 * who still decide never block each other: whoever confirms first gets it. The search in
 * `lib/matching/orchestrator.ts` is stricter and also keeps the time of open matches free.
 */
export class ProviderCapacityExceededError extends Error {}

export const CAPACITY_EXCEEDED_RESPONSE = {
  code: 'CAPACITY_EXCEEDED',
  message: 'This provider has no booking capacity for the requested time or date.',
} as const;

type TimedOrder = { id: string; scheduledAt: Date | null; scheduleFlexibility: string };

const hasFixedTime = (order: TimedOrder): order is TimedOrder & { scheduledAt: Date } =>
  order.scheduleFlexibility === 'specific' && order.scheduledAt !== null;

/** One booking at a time per provider, shared with direct bookings and walk-ins. Take it before any row lock. */
export async function lockProviderCalendar(
  tx: Prisma.TransactionClient,
  order: TimedOrder,
  providerId: string,
): Promise<void> {
  if (!hasFixedTime(order)) return;
  const lockKey = JSON.stringify(['direct-booking', providerId]);
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
}

/** Needs `lockProviderCalendar` in the same transaction. The order itself does not count. */
export async function assertProviderHasRoom(
  tx: Prisma.TransactionClient,
  order: TimedOrder,
  providerId: string,
  maxDailyBookings: number | undefined,
): Promise<void> {
  if (!hasFixedTime(order)) return;
  const dayStart = new Date(order.scheduledAt);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);
  const slotStart = new Date(Math.floor(order.scheduledAt.getTime() / 60_000) * 60_000);
  const slotEnd = new Date(slotStart.getTime() + 60_000);
  const taken = {
    matchedProviderId: providerId,
    id: { not: order.id },
    status: { in: [
      OrderStatus.contracted, OrderStatus.paid,
      OrderStatus.in_progress, OrderStatus.completed, OrderStatus.disputed, OrderStatus.closed,
    ] },
  };
  const dailyCount = await tx.order.count({ where: { ...taken, scheduledAt: { gte: dayStart, lt: dayEnd } } });
  if (
    (maxDailyBookings !== undefined && dailyCount >= maxDailyBookings) ||
    (await tx.order.findFirst({
      where: { ...taken, scheduledAt: { gte: slotStart, lt: slotEnd } },
      select: { id: true },
    })) ||
    // An appointment with a customer the business added by hand.
    (await tx.staffSlotBlock.findFirst({
      where: { staffId: providerId, workspaceCustomerId: { not: null }, startAt: { lt: slotEnd }, endAt: { gt: slotStart } },
      select: { id: true },
    }))
  ) {
    throw new ProviderCapacityExceededError();
  }
}
