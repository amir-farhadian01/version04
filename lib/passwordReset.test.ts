import { beforeEach, expect, it, vi } from 'vitest';

const table = vi.hoisted(() => ({ deleteMany: vi.fn(), findMany: vi.fn(), updateMany: vi.fn(), create: vi.fn() }));
vi.mock('./db.js', () => ({ default: { passwordResetToken: table } }));

import { createPasswordResetToken, hashToken } from './passwordReset.js';

const minutesAgo = (minutes: number) => ({ createdAt: new Date(Date.now() - minutes * 60_000) });

beforeEach(() => { vi.resetAllMocks(); table.findMany.mockResolvedValue([]); });

it('saves only the hash and ends the earlier link', async () => {
  table.findMany.mockResolvedValue([minutesAgo(2)]);
  const token = await createPasswordResetToken('u1');
  expect(table.updateMany).toHaveBeenCalledTimes(1);
  expect(table.create.mock.calls[0][0].data.tokenHash).toBe(hashToken(token!));
});

it.each([
  ['a moment after the last one', [minutesAgo(0.5)]],
  ['after five in one hour', [10, 20, 30, 40, 50].map(minutesAgo)],
])('makes no new link %s and leaves the last one alone', async (_when, recent) => {
  table.findMany.mockResolvedValue(recent);
  expect(await createPasswordResetToken('u1')).toBeNull();
  expect(table.updateMany).not.toHaveBeenCalled();
  expect(table.create).not.toHaveBeenCalled();
});
