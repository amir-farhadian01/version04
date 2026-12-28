import type { Order, Prisma } from '@prisma/client';
import prisma from './db.js';
import { assertProviderHasRoom, ProviderCapacityExceededError } from './bookingCapacity.js';

type Choice = Pick<Order, 'serviceCatalogId' | 'customerPicks'>;

/** The package at which the customer pressed "book", with its business. The request goes to it first. */
export async function chosenPackage({ serviceCatalogId, customerPicks }: Choice) {
  const id = (customerPicks as { packageId?: unknown } | null)?.packageId;
  if (typeof id !== 'string') return null;
  return prisma.providerServicePackage.findFirst({
    where: { id, serviceCatalogId },
    select: { id: true, providerId: true, maxDailyBookings: true, durationMinutes: true, slotDurationMinutes: true, workspace: { select: { id: true, name: true } } },
  });
}

export async function chosenPackageId(order: Choice): Promise<string | null> {
  return (await chosenPackage(order))?.id ?? null;
}

/** Whether the business can take the time of the request. A full one is not asked, so that nobody waits for it. */
export async function hasRoom(
  order: Pick<Order, 'id' | 'scheduledAt' | 'scheduleFlexibility'>,
  pkg: { providerId: string; maxDailyBookings: number; durationMinutes: number | null },
  db: Prisma.TransactionClient = prisma,
): Promise<boolean> {
  try {
    await assertProviderHasRoom(db, order, pkg.providerId, pkg);
    return true;
  } catch (error) {
    if (error instanceof ProviderCapacityExceededError) return false;
    throw error;
  }
}
