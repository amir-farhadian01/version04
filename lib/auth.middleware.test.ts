import { beforeEach, expect, it, vi } from 'vitest';

const { findUnique, isTokenBlacklisted } = vi.hoisted(() => ({ findUnique: vi.fn(), isTokenBlacklisted: vi.fn() }));
vi.mock('./db.js', () => ({ default: { user: { findUnique } } }));
vi.mock('./tokenBlacklist.js', () => ({ isTokenBlacklisted }));
vi.mock('./jwt.js', () => ({ verifyAccessToken: () => ({ userId: 'user-1', role: 'owner', email: 'x@example.invalid' }) }));

import { authenticate, optionalAuthenticate, type AuthRequest } from './auth.middleware.js';

beforeEach(() => {
  findUnique.mockResolvedValue({ role: 'customer', status: 'active' });
  isTokenBlacklisted.mockResolvedValue(false);
});

const run = async (middleware: typeof authenticate) => {
  const req = { headers: { authorization: 'Bearer token' } } as AuthRequest;
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  await middleware(req, res as never, next);
  return { user: req.user, next, status: res.status };
};

it('takes the role from the database', async () => {
  for (const middleware of [authenticate, optionalAuthenticate]) {
    expect((await run(middleware)).user?.role).toBe('customer');
  }
});

it.each([
  ['a suspended account', () => findUnique.mockResolvedValue({ role: 'customer', status: 'suspended' })],
  ['a deleted account', () => findUnique.mockResolvedValue(null)],
  ['a token after signing out', () => isTokenBlacklisted.mockResolvedValue(true)],
])('refuses %s, which sees a public page as a guest', async (_name, prepare) => {
  prepare();
  const refused = await run(authenticate);
  expect(refused.status).toHaveBeenCalledWith(401);
  expect(refused.next).not.toHaveBeenCalled();
  const guest = await run(optionalAuthenticate);
  expect(guest.user).toBeUndefined();
  expect(guest.next).toHaveBeenCalledTimes(1);
});
