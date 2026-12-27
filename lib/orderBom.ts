/**
 * lib/orderBom.ts — Inventory-linked Service BOM (G8)
 *
 * Deducts product stock quantities when the work of an order starts. An order can be
 * cancelled only before that, so there is never stock to return.
 *
 * Products store their current stock in `Product.stockQuantity`.
 * BOM lines are stored in `ProductInPackage` (aliased as `bomItems` on
 * ProviderServicePackage).
 */

import type { Prisma } from '@prisma/client';

export interface BomDeductionResult {
  /** Number of BOM lines successfully deducted */
  processed: number;
  /** Per-line errors (insufficient stock, missing product, etc.) */
  errors: { productId: string; name: string; error: string }[];
}

/**
 * Deduct stock quantities for all BOM items linked to an order's
 * matched service package.
 *
 * Runs in the transaction that starts the work. When `errors` is not empty the
 * caller must roll back, so that no line stays deducted for work that did not start.
 */
export async function deductBomInventory(
  tx: Prisma.TransactionClient,
  orderId: string,
): Promise<BomDeductionResult> {
  const result: BomDeductionResult = { processed: 0, errors: [] };

  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      matchedPackage: {
        select: {
          // One order for everybody, so two starts cannot wait for each other's products.
          bom: { orderBy: { productId: 'asc' }, include: { product: true } },
        },
      },
    },
  });

  for (const item of order?.matchedPackage?.bom ?? []) {
    // Labour and similar lines have no stock count: there is nothing to run out of.
    if (item.product.stockQuantity === null) continue;
    const deducted = await tx.product.updateMany({
      where: { id: item.productId, stockQuantity: { gte: item.quantity } },
      data: { stockQuantity: { decrement: item.quantity } },
    });
    if (deducted.count === 1) {
      result.processed++;
    } else {
      result.errors.push({
        productId: item.productId,
        name: item.product.name,
        error: `Insufficient stock for ${item.product.name}: have ${item.product.stockQuantity}, need ${item.quantity}`,
      });
    }
  }

  return result;
}
