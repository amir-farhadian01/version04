import type { Order } from '@prisma/client';
import prisma from './db.js';
import { assertProviderHasRoom, ProviderCapacityExceededError } from './bookingCapacity.js';
import { checkPackageCapacity } from './orderCapacity.js';

type Choice = Pick<Order, 'serviceCatalogId' | 'customerPicks'>;

/** The package at which the customer pressed "book", with its business. The request goes to it first. */
export async function chosenPackage({ serviceCatalogId, customerPicks }: Choice) {
  const id = (customerPicks as { packageId?: unknown } | null)?.packageId;
  if (typeof id !== 'string') return null;
  return prisma.providerServicePackage.findFirst({
    where: { id, serviceCatalogId },
    select: { id: true, workspace: { select: { id: true, name: true } } },
  });
}

export async function chosenPackageId(order: Choice): Promise<string | null> {
  return (await chosenPackage(order))?.id ?? null;
}

/** Whether the business can take the time of the request. */
async function hasRoom(
  order: Pick<Order, 'id' | 'scheduledAt' | 'scheduleFlexibility'>,
  pkg: { providerId: string; maxDailyBookings: number; durationMinutes: number | null },
): Promise<boolean> {
  try {
    await assertProviderHasRoom(prisma, order, pkg.providerId, pkg);
    return true;
  } catch (error) {
    if (error instanceof ProviderCapacityExceededError) return false;
    throw error;
  }
}

/**
 * The packages of the chosen business, for this service, that have no room at the time of the request.
 * No search invites them, so that nobody waits for a business that is full. Read again before each
 * search, and nothing is saved: a business that was not asked does not see the request.
 */
export async function fullPackagesOfChosen(
  order: Choice & Pick<Order, 'id' | 'scheduledAt' | 'scheduleFlexibility'>,
): Promise<string[]> {
  const chosen = await chosenPackage(order);
  if (!chosen) return [];
  const packages = await prisma.providerServicePackage.findMany({
    where: { workspaceId: chosen.workspace.id, serviceCatalogId: order.serviceCatalogId },
    select: { id: true, providerId: true, maxDailyBookings: true, durationMinutes: true, slotDurationMinutes: true },
  });
  const { overCapacity } = await checkPackageCapacity(packages.map((pkg) => ({ package: pkg })), order.scheduledAt);
  const full = new Set(overCapacity.map(({ packageId }) => packageId));
  for (const pkg of packages) if (!full.has(pkg.id) && !(await hasRoom(order, pkg))) full.add(pkg.id);
  return [...full];
}
