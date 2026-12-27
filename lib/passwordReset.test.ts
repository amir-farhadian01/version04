import { beforeEach, expect, it, vi } from 'vitest';

const table = vi.hoisted(() => ({ deleteMany: vi.fn(), findMany: vi.fn(), updateMany: vi.fn(), create: vi.fn() }));
vi.mock('./db.js', () => ({ default: { passwordResetToken: table } }));

import { createPasswordResetToken, hashToken } from './passwordReset.js';

const minutesAgo = (minutes: number, usedAt: Date | null = null) => {
  const createdAt = new Date(Date.now() - minutes * 60_000);
  return { createdAt, usedAt, expiresAt: new Date(createdAt.getTime() + 15 * 60_000) };
};

beforeEach(() => { vi.resetAllMocks(); table.findMany.mockResolvedValue([]); });

it('saves only the hash and ends the earlier link', async () => {
  table.findMany.mockResolvedValue([minutesAgo(2)]);
  const token = await createPasswordResetToken('u1');
  expect(table.updateMany).toHaveBeenCalledTimes(1);
  expect(table.create.mock.calls[0][0].data.tokenHash).toBe(hashToken(token!));
});

it.each([
  ['a moment after the last one', [minutesAgo(0.5)]],
  ['after five in one hour', [10, 20, 30, 40, 50].map((minutes) => minutesAgo(minutes))],
])('makes no new link %s and leaves the last one alone', async (_when, recent) => {
  table.findMany.mockResolvedValue(recent);
  expect(await createPasswordResetToken('u1')).toBeNull();
  expect(table.updateMany).not.toHaveBeenCalled();
  expect(table.create).not.toHaveBeenCalled();
});

it.each([
  ['five links have all expired', [16, 20, 30, 40, 50].map((minutes) => minutesAgo(minutes))],
  ['the last link was just used', [minutesAgo(0.5, new Date())]],
])('makes a new link when %s, so nobody can block a recovery', async (_when, recent) => {
  table.findMany.mockResolvedValue(recent);
  expect(await createPasswordResetToken('u1')).toEqual(expect.any(String));
});
