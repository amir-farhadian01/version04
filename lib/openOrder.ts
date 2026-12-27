import { OrderStatus, type Prisma } from '@prisma/client';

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

/** As `holdOrder`, for an order that has no business yet. */
export async function holdRequest(
  tx: Prisma.TransactionClient,
  orderId: string,
  statuses: readonly OrderStatus[] = SEARCHING,
): Promise<boolean> {
  const order = await holdOrder(tx, orderId, statuses);
  return order !== null && order.matchedProviderId === null;
}
