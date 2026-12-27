import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = { id: string; userId: string; tokenHash: string; device: string | null; lastUsedAt: Date; expiresAt: Date };
const table = vi.hoisted(() => ({ rows: [] as Row[] }));

/** A small stand-in for the table: enough of `where` to see who stays signed in. */
vi.mock('./db.js', () => {
  const holds = (value: unknown, rule: unknown): boolean => {
    if (rule === null || typeof rule !== 'object') return value === rule;
    const { lt, gt, not, in: list } = rule as { lt?: Date; gt?: Date; not?: unknown; in?: unknown[] };
    return (!lt || (value as Date) < lt) && (!gt || (value as Date) > gt) && (not === undefined || value !== not) && (!list || list.includes(value));
  };
  const match = (where: Record<string, unknown>) => (row: Row) =>
    Object.entries(where).every(([key, rule]) => holds(row[key as keyof Row], rule));
  return { default: { userSession: {
    create: async ({ data }: { data: Row }) => { table.rows.push({ lastUsedAt: new Date(), ...data }); },
    findFirst: async ({ where }: { where: Record<string, unknown> }) => {
      const row = table.rows.find(match(where));
      return row ? { ...row, user: { id: row.userId, email: 'sam@example.test', role: 'customer', username: null } } : null;
    },
    findMany: async ({ where, skip }: { where: Record<string, unknown>; skip: number }) =>
      table.rows.filter(match(where)).sort((a, b) => b.lastUsedAt.getTime() - a.lastUsedAt.getTime()).slice(skip),
    updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Partial<Row> }) => {
      const hit = table.rows.filter(match(where));
      hit.forEach((row) => Object.assign(row, data));
      return { count: hit.length };
    },
    deleteMany: async ({ where }: { where: Record<string, unknown> }) => { table.rows = table.rows.filter((row) => !match(where)(row)); },
  } } };
});

import { endAllSessions, endSessionOfToken, findSession, MAX_SESSIONS, renewSession, startSession } from './userSessions.js';
import { verifyAccessToken } from './jwt.js';

const sam = { id: 'sam', email: 'sam@example.test', role: 'customer', username: 'sam' } as const;
const kim = { ...sam, id: 'kim' } as const;

beforeEach(() => {
  table.rows = [];
  vi.stubEnv('JWT_SECRET', 'synthetic-access-secret');
  vi.stubEnv('JWT_REFRESH_SECRET', 'synthetic-refresh-secret');
});

describe('a person signed in on several devices', () => {
  it('keeps the first device signed in when a second one signs in', async () => {
    const phone = await startSession(sam, 'iPhone');
    const laptop = await startSession(sam, 'Windows');
    expect(phone.refreshToken).not.toBe(laptop.refreshToken);
    expect(await findSession(phone.refreshToken)).toMatchObject({ userId: 'sam', device: 'iPhone' });
    expect(await findSession(laptop.refreshToken)).toMatchObject({ device: 'Windows' });
  });

  it('never stores the token itself', async () => {
    const { refreshToken } = await startSession(sam, null);
    expect(JSON.stringify(table.rows)).not.toContain(refreshToken);
  });

  it('gives a device new tokens once, and refuses the old one afterwards', async () => {
    const old = (await startSession(sam, null)).refreshToken;
    const other = (await startSession(sam, null)).refreshToken;
    const session = (await findSession(old))!;
    const next = (await renewSession(session, old))!;
    expect(next.refreshToken).not.toBe(old);
    expect(verifyAccessToken(next.accessToken).sid).toBe(session.id);
    expect(await renewSession(session, old)).toBeNull();
    expect(await findSession(old)).toBeNull();
    expect(await findSession(next.refreshToken)).not.toBeNull();
    expect(await findSession(other)).not.toBeNull();
  });

  it('signs out one device or all of them, and nobody else', async () => {
    const [a] = [await startSession(sam, 'a'), await startSession(sam, 'b'), await startSession(sam, 'c')];
    const kims = await startSession(kim, 'k');
    await endSessionOfToken(a.refreshToken);
    expect(table.rows.map((row) => row.device)).toEqual(['b', 'c', 'k']);
    await endAllSessions('sam');
    expect(table.rows.map((row) => row.device)).toEqual(['k']);
    expect(await findSession(kims.refreshToken)).not.toBeNull();
  });

  it('ends the session when a token comes back that was replaced long ago', async () => {
    const old = (await startSession(sam, 'phone')).refreshToken;
    const next = (await renewSession((await findSession(old))!, old))!.refreshToken;
    // Two requests at the same moment: refused, but the session goes on.
    expect(await findSession(old)).toBeNull();
    expect(await findSession(next)).not.toBeNull();
    table.rows[0].lastUsedAt = new Date(Date.now() - 5 * 60 * 1000);
    expect(await findSession(old)).toBeNull();
    expect(await findSession(next)).toBeNull();
  });

  it('signs out with a token that was replaced already', async () => {
    const old = (await startSession(sam, 'phone')).refreshToken;
    await renewSession((await findSession(old))!, old);
    await endSessionOfToken(old);
    expect(table.rows).toEqual([]);
  });

  it('ends a session that ran out and cleans it up at the next sign-in', async () => {
    const { refreshToken } = await startSession(sam, 'old');
    table.rows[0].expiresAt = new Date(Date.now() - 1);
    expect(await findSession(refreshToken)).toBeNull();
    await startSession(sam, 'new');
    expect(table.rows.map((row) => row.device)).toEqual(['new']);
  });

  it('signs out the device that was away longest once there are too many', async () => {
    for (let i = 0; i <= MAX_SESSIONS; i++) {
      table.rows.forEach((row) => { row.lastUsedAt = new Date(row.lastUsedAt.getTime() - 1000); });
      await startSession(sam, `d${i}`);
    }
    expect(table.rows).toHaveLength(MAX_SESSIONS);
    expect(table.rows.some((row) => row.device === 'd0')).toBe(false);
  });
});
