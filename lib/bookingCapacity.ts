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

/** A booking whose package has no length counts as one hour. */
export const USUAL_MINUTES = 60;

/** Whether the provider is with a customer the business added by hand during a booking that starts then. */
export async function hasOwnAppointment(
  tx: Prisma.TransactionClient,
  providerId: string,
  startAt: Date,
  durationMinutes: number | null | undefined,
): Promise<boolean> {
  const endAt = new Date(startAt.getTime() + (durationMinutes ?? USUAL_MINUTES) * 60_000);
  return (await tx.staffSlotBlock.findFirst({
    where: { staffId: providerId, workspaceCustomerId: { not: null }, startAt: { lt: endAt }, endAt: { gt: startAt } },
    select: { id: true },
  })) !== null;
}

/** Needs `lockProviderCalendar` in the same transaction. The order itself does not count. */
export async function assertProviderHasRoom(
  tx: Prisma.TransactionClient,
  order: TimedOrder,
  providerId: string,
  pkg: { maxDailyBookings?: number; durationMinutes?: number | null } | null | undefined,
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
    (pkg?.maxDailyBookings !== undefined && dailyCount >= pkg.maxDailyBookings) ||
    (await tx.order.findFirst({
      where: { ...taken, scheduledAt: { gte: slotStart, lt: slotEnd } },
      select: { id: true },
    })) ||
    (await hasOwnAppointment(tx, providerId, order.scheduledAt, pkg?.durationMinutes))
  ) {
    throw new ProviderCapacityExceededError();
  }
}
