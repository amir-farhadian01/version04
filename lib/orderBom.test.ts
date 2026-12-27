/**
 * lib/orderBom.test.ts — Tests for G8 Inventory-Linked Service BOM
 *
 * Tests deductBomInventory and restoreBomInventory using mocked Prisma.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Prisma } from '@prisma/client';

// ─── Mock Prisma ────────────────────────────────────────────────────────────

const mockFindUnique = vi.fn();
const mockUpdate = vi.fn();

vi.mock('../lib/db.js', () => ({
  default: {
    order: {
      findUnique: mockFindUnique,
    },
    product: {
      update: mockUpdate,
    },
  },
}));

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Build a mock order with a matched package containing BOM items.
 */
function makeOrderWithBom(
  bomItems: Array<{
    productId: string;
    quantity: number;
    product: { id: string; name: string; stockQuantity: number | null };
  }>,
) {
  return {
    id: 'order-1',
    matchedPackageId: 'pkg-1',
    matchedPackage: {
      id: 'pkg-1',
      bom: bomItems,
    },
  };
}

/**
 * Build a mock order with no matched package (no BOM).
 */
function makeOrderWithoutPackage() {
  return {
    id: 'order-2',
    matchedPackageId: null,
    matchedPackage: null,
  };
}

/**
 * Build a mock order with a matched package but no BOM items.
 */
function makeOrderWithEmptyBom() {
  return {
    id: 'order-3',
    matchedPackageId: 'pkg-2',
    matchedPackage: {
      id: 'pkg-2',
      bom: [],
    },
  };
}

// ─── Tests: deductBomInventory ──────────────────────────────────────────────

describe('deductBomInventory', () => {
  const line = (productId: string, quantity: number, stockQuantity: number | null) =>
    ({ productId, quantity, product: { id: productId, name: `Name of ${productId}`, stockQuantity } });
  const updateMany = vi.fn();
  const deduct = async (order: object | null) => {
    const { deductBomInventory } = await import('./orderBom.js');
    const tx = { order: { findUnique: async () => order }, product: { updateMany } };
    return deductBomInventory(tx as unknown as Prisma.TransactionClient, 'order-1');
  };

  beforeEach(() => {
    vi.resetAllMocks();
    updateMany.mockResolvedValue({ count: 1 });
  });

  it.each([
    ['the order does not exist', null],
    ['the order has no package', makeOrderWithoutPackage()],
    ['the package has no materials', makeOrderWithEmptyBom()],
  ])('deducts nothing when %s', async (_name, order) => {
    expect(await deduct(order)).toEqual({ processed: 0, errors: [] });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('deducts every line, and only while there is enough stock', async () => {
    expect(await deduct(makeOrderWithBom([line('prod-1', 2, 10), line('prod-2', 1, 5)]))).toEqual({ processed: 2, errors: [] });
    expect(updateMany.mock.calls.map(([query]) => query)).toEqual([
      { where: { id: 'prod-1', stockQuantity: { gte: 2 } }, data: { stockQuantity: { decrement: 2 } } },
      { where: { id: 'prod-2', stockQuantity: { gte: 1 } }, data: { stockQuantity: { decrement: 1 } } },
    ]);
  });

  it('reports each line that has not enough stock', async () => {
    updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValue({ count: 0 });
    const result = await deduct(makeOrderWithBom([line('prod-1', 1, 1), line('prod-2', 99, 10), line('prod-3', 1, 0)]));
    expect(result.processed).toBe(1);
    expect(result.errors.map(({ productId, error }) => [productId, error])).toEqual([
      ['prod-2', 'Insufficient stock for Name of prod-2: have 10, need 99'],
      ['prod-3', 'Insufficient stock for Name of prod-3: have 0, need 1'],
    ]);
  });

  it('leaves a line without a stock count alone, such as labour', async () => {
    const result = await deduct(makeOrderWithBom([line('labour', 1, null), line('prod-1', 2, 10)]));
    expect(result).toEqual({ processed: 1, errors: [] });
    expect(updateMany.mock.calls.map(([query]) => query.where.id)).toEqual(['prod-1']);
  });
});

// ─── Tests: restoreBomInventory ─────────────────────────────────────────────

describe('restoreBomInventory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('skips restoration when order has no matched package', async () => {
    mockFindUnique.mockResolvedValue(makeOrderWithoutPackage());

    const { restoreBomInventory } = await import('./orderBom.js');
    const result = await restoreBomInventory('order-2');

    expect(result.processed).toBe(0);
    expect(result.errors).toHaveLength(0);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('restores inventory for each BOM item', async () => {
    const bomItems = [
      {
        productId: 'prod-1',
        quantity: 2,
        product: { id: 'prod-1', name: 'Paint Bucket', stockQuantity: 8 },
      },
      {
        productId: 'prod-2',
        quantity: 1,
        product: { id: 'prod-2', name: 'Brush Set', stockQuantity: 4 },
      },
    ];
    mockFindUnique.mockResolvedValue(makeOrderWithBom(bomItems));
    mockUpdate.mockResolvedValue({});

    const { restoreBomInventory } = await import('./orderBom.js');
    const result = await restoreBomInventory('order-1');

    expect(result.processed).toBe(2);
    expect(result.errors).toHaveLength(0);
    expect(mockUpdate).toHaveBeenCalledTimes(2);
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: 'prod-1' },
      data: { stockQuantity: { increment: 2 } },
    });
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: 'prod-2' },
      data: { stockQuantity: { increment: 1 } },
    });
  });

  it('handles update failure gracefully', async () => {
    const bomItems = [
      {
        productId: 'prod-1',
        quantity: 2,
        product: { id: 'prod-1', name: 'Paint Bucket', stockQuantity: 8 },
      },
    ];
    mockFindUnique.mockResolvedValue(makeOrderWithBom(bomItems));
    mockUpdate.mockRejectedValue(new Error('Update failed'));

    const { restoreBomInventory } = await import('./orderBom.js');
    const result = await restoreBomInventory('order-1');

    expect(result.processed).toBe(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].error).toContain('Update failed');
  });
});
