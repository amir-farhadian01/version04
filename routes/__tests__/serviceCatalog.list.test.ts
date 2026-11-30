import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';

/**
 * ONBOARD-CATALOG-001 defect 1 — GET /api/service-catalog (root) previously
 * returned 404: the router only exposed /by-category/:categoryId, so the
 * provider onboarding / MyPackages catalog loader had no endpoint to call.
 *
 * Labelled DB MOCK: prisma (lib/db.js) is fully mocked — no real database is
 * contacted by this suite. The mock records findMany arguments, so the public
 * visibility contract (active + not archived), stable ordering, and the
 * minimal public field whitelist are asserted at the query boundary.
 */
const findMany = vi.hoisted(() => vi.fn());

vi.mock('../../lib/db.js', () => {
  const prisma = { serviceCatalog: { findMany } };
  // serviceCatalog.ts imports the default export; sibling libs may use the
  // named export — expose both views of the same mock.
  return { default: prisma, prisma };
});

import serviceCatalogRoutes from '../serviceCatalog.js';

const app = express();
app.use(cookieParser());
app.use(express.json());
app.use('/api/service-catalog', serviceCatalogRoutes);

interface CatalogRow {
  id: string;
  name: string;
  category: string | null;
  slug: string;
  categoryId: string;
  lockedBookingMode: string | null;
}

const row = (over: Partial<CatalogRow> = {}): CatalogRow => ({
  id: 'cat-1',
  name: 'Hair styling',
  category: 'Beauty',
  slug: 'hair-styling',
  categoryId: 'categoryId-1',
  lockedBookingMode: 'booking',
  ...over,
});

const firstArgs = (): Record<string, unknown> | undefined =>
  findMany.mock.calls[0]?.[0] as Record<string, unknown> | undefined;

describe('GET /api/service-catalog (root list — ONBOARD-CATALOG-001)', () => {
  beforeEach(() => {
    findMany.mockReset();
  });

  it('answers 200 with the { items } envelope on the root path (no longer 404)', async () => {
    const rows = [row(), row({ id: 'cat-2', name: 'Barbering', category: null, lockedBookingMode: null })];
    findMany.mockResolvedValueOnce(rows);

    const res = await request(app).get('/api/service-catalog');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: rows });
  });

  it('enforces the public visibility contract: active and not archived only', async () => {
    findMany.mockResolvedValueOnce([]);

    const res = await request(app).get('/api/service-catalog');

    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([]);
    expect(findMany).toHaveBeenCalledTimes(1);
    // The filter is pushed to the DB layer (mocked here): inactive or archived
    // catalogs must be excluded by exactly this where clause.
    expect(firstArgs()?.where).toEqual({ isActive: true, archivedAt: null });
  });

  it('lists catalogs globally (no category scope) with stable name ordering', async () => {
    findMany.mockResolvedValueOnce([]);

    await request(app).get('/api/service-catalog');

    const args = firstArgs();
    expect(args?.orderBy).toEqual({ name: 'asc' });
    expect(args?.where).not.toHaveProperty('categoryId');
  });

  it('selects only the minimal public fields (no private/provider fields)', async () => {
    findMany.mockResolvedValueOnce([]);

    await request(app).get('/api/service-catalog');

    expect(firstArgs()?.select).toEqual({
      id: true,
      name: true,
      category: true,
      slug: true,
      categoryId: true,
      lockedBookingMode: true,
    });
  });

  it('returns a 500 JSON error when the catalog read fails', async () => {
    findMany.mockRejectedValueOnce(new Error('db down'));

    const res = await request(app).get('/api/service-catalog');

    expect(res.status).toBe(500);
    expect(typeof res.body.error).toBe('string');
  });
});
