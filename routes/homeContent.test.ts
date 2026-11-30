// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

// Prisma mock state — the findFirst/findMany mocks implement the same matching
// semantics as Prisma, so a handler that does not pass the publication
// predicate (e.g. the old findUnique-based detail) fails these tests.
const prismaState = vi.hoisted(() => ({
  findFirst: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
}));

vi.mock('../lib/db.js', () => ({
  default: {
    homeNewsArticle: {
      findFirst: prismaState.findFirst,
      findMany: prismaState.findMany,
      count: prismaState.count,
    },
  },
}));

vi.mock('../lib/jwt.js', () => ({
  verifyAccessToken: vi.fn(),
}));

import express from 'express';
import homeContentRoutes, { publishedNewsWhere } from './homeContent.js';

// ─── Fixture articles covering every publication state ─────────────────────
// Anchored to runtime Date.now() so state boundaries hold regardless of when
// the suite runs (the handler evaluates against its own current time).
const DAY = 86_400_000;
const HOUR = 3_600_000;

function fixture(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    isActive: true,
    archivedAt: null,
    publishedAt: new Date(Date.now() - DAY),
    expiresAt: null,
    title: id,
    ...overrides,
  };
}

const fixtures = [
  fixture('published'),
  fixture('unpublished', { publishedAt: null }),
  fixture('inactive', { isActive: false }),
  fixture('future', { publishedAt: new Date(Date.now() + DAY) }),
  fixture('expired', { expiresAt: new Date(Date.now() - HOUR) }),
  fixture('archived', { archivedAt: new Date(Date.now() - DAY) }),
];

// Evaluates a Prisma `where` clause against an in-memory article.
function matchesWhere(where: Record<string, any>, article: Record<string, any>): boolean {
  if (where.id !== undefined && where.id !== article.id) return false;
  if (where.isActive === true && article.isActive !== true) return false;
  if (where.archivedAt === null && article.archivedAt !== null) return false;
  const p = where.publishedAt;
  if (p?.not === null && article.publishedAt === null) return false;
  if (p?.lte && !(article.publishedAt && article.publishedAt.getTime() <= p.lte.getTime())) return false;
  if (Array.isArray(where.OR)) {
    const ok = where.OR.some((branch: Record<string, any>) => {
      if (branch.expiresAt === null) return article.expiresAt === null;
      if (branch.expiresAt?.gte) {
        return article.expiresAt !== null && article.expiresAt.getTime() >= branch.expiresAt.gte.getTime();
      }
      return false;
    });
    if (!ok) return false;
  }
  return true;
}

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/home', homeContentRoutes);
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((err) => (err ? reject(err) : resolve())),
  );
});

beforeEach(() => {
  vi.clearAllMocks();
  prismaState.findFirst.mockImplementation((args: Record<string, any>) =>
    fixtures.find((a) => matchesWhere(args.where, a)) ?? null,
  );
  prismaState.findMany.mockImplementation((args: Record<string, any>) =>
    fixtures.filter((a) => matchesWhere(args.where, a)),
  );
  prismaState.count.mockImplementation((args: Record<string, any>) =>
    fixtures.filter((a) => matchesWhere(args.where, a)).length,
  );
});

describe('publishedNewsWhere predicate', () => {
  it('enforces the list contract: active, non-archived, publishedAt <= now, non-expired', () => {
    const now = new Date('2026-10-30T12:00:00.000Z');
    const where = publishedNewsWhere(now) as Record<string, any>;
    expect(where.isActive).toBe(true);
    expect(where.archivedAt).toBeNull();
    expect(where.publishedAt).toMatchObject({ not: null });
    expect((where.publishedAt.lte as Date).getTime()).toBe(now.getTime());
    expect(where.OR).toEqual([{ expiresAt: null }, { expiresAt: { gte: now } }]);
  });
});

describe('GET /api/home/news/:id publication boundary', () => {
  it('returns 200 only for a published (active, non-expired) article', async () => {
    const res = await fetch(`${baseUrl}/api/home/news/published`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { id: string } };
    expect(body.data.id).toBe('published');
  });

  it.each(['missing', 'unpublished', 'inactive', 'future', 'expired', 'archived'])(
    'returns 404 for %s article',
    async (id) => {
      const res = await fetch(`${baseUrl}/api/home/news/${id}`);
      expect(res.status).toBe(404);
      const body = (await res.json()) as { code: string };
      expect(body.code).toBe('NOT_FOUND');
    },
  );
});

describe('GET /api/home/news list uses the shared predicate', () => {
  it('returns only published articles and passes the shared where clause', async () => {
    const res = await fetch(`${baseUrl}/api/home/news`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: Array<{ id: string }>; total: number };
    expect(body.data.map((a) => a.id)).toEqual(['published']);
    expect(body.total).toBe(1);

    const where = prismaState.findMany.mock.calls[0][0].where as Record<string, any>;
    expect(where.isActive).toBe(true);
    expect(where.archivedAt).toBeNull();
    expect(where.publishedAt).toMatchObject({ not: null, lte: expect.any(Date) });
    expect(where.OR).toEqual([{ expiresAt: null }, { expiresAt: { gte: expect.any(Date) } }]);
  });
});
