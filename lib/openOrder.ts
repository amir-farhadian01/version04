import { OrderStatus, type Prisma } from '@prisma/client';
import prisma from './db.js';

/** The order was cancelled, chosen or started while a business was being looked for. */
export class OrderNotOpenError extends Error {
  constructor() {
    super('The order changed in the meantime');
    this.name = 'OrderNotOpenError';
  }
}

/** The request still looks for a business. */
export const SEARCHING: readonly OrderStatus[] = [OrderStatus.submitted, OrderStatus.matching];

/**
 * Holds the order until the end of the transaction, so that a cancellation or a choice at the
 * same moment is saved before this or after it. Returns null when the order is in another state.
 */
export async function holdOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
  statuses: readonly OrderStatus[],
): Promise<{ matchedProviderId: string | null } | null> {
  const [order] = await tx.$queryRaw<{ status: OrderStatus; matchedProviderId: string | null }[]>`
    SELECT status::text AS status, "matchedProviderId" FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
  return order && statuses.includes(order.status) ? { matchedProviderId: order.matchedProviderId } : null;
}

/** As `holdOrder`, for a request that still looks for a business. */
export async function holdRequest(
  tx: Prisma.TransactionClient,
  orderId: string,
): Promise<boolean> {
  const order = await holdOrder(tx, orderId, SEARCHING);
  return order !== null && order.matchedProviderId === null;
}

const DAY = 24 * 3600 * 1000;

/** A business accepted: the customer gets at least a day to choose it before the request is closed. */
export async function giveTimeToChoose(orderId: string, now: Date): Promise<void> {
  const until = new Date(now.getTime() + DAY);
  await prisma.order.updateMany({
    where: { id: orderId, status: OrderStatus.matching, matchingExpiresAt: { lt: until } },
    data: { matchingExpiresAt: until },
  });
}
