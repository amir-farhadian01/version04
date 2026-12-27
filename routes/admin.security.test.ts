import express, { type NextFunction, type Request, type Response } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  auditCreate: vi.fn(),
  createPasswordResetToken: vi.fn(),
  endTokens: vi.fn(),
  endAllSessions: vi.fn(),
  userUpdate: vi.fn(),
  userDelete: vi.fn(),
  userFindMany: vi.fn(),
  actor: { userId: 'admin-user', role: 'platform_admin' },
  isEmailConfigured: vi.fn(),
  sendEmail: vi.fn(),
}));

vi.mock('../lib/db.js', () => {
  const db = {
    user: { findUnique: mocks.userFindUnique, findMany: mocks.userFindMany, update: mocks.userUpdate, delete: mocks.userDelete },
    webAuthnCredential: { deleteMany: vi.fn() },
    auditLog: { create: mocks.auditCreate },
    $transaction: (work: (tx: unknown) => unknown) => work(db),
  };
  return { default: db };
});
vi.mock('../lib/passwordReset.js', () => ({
  createPasswordResetToken: mocks.createPasswordResetToken, endPasswordResetTokens: mocks.endTokens, PASSWORD_RESET_TTL_MS: 900_000,
}));
vi.mock('../lib/emailSender.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/emailSender.js')>()), isEmailConfigured: mocks.isEmailConfigured, sendEmail: mocks.sendEmail,
}));
vi.mock('../lib/userSessions.js', () => ({ endAllSessions: mocks.endAllSessions }));
vi.mock('../lib/auth.middleware.js', () => ({
  authenticate: (req: Request & { user?: unknown }, _res: Response, next: NextFunction) => {
    req.user = mocks.actor;
    next();
  },
  isAdmin: (_req: Request, _res: Response, next: NextFunction) => next(),
  requireRole: (...roles: string[]) => (_req: Request, res: Response, next: NextFunction) => {
    if (roles.includes(mocks.actor.role)) next();
    else res.status(403).json({ error: 'Forbidden' });
  },
}));
vi.mock('../lib/dependencyCatalog.js', () => ({
  buildDefaultDependencyCatalog: vi.fn(), catalogToText: vi.fn(), isDependencyCatalogV1: vi.fn(),
}));
vi.mock('../lib/adminUsersList.js', () => ({ getAdminUsersList: vi.fn(), getAdminUserIds: vi.fn() }));
vi.mock('../lib/adminUserDetail.js', () => ({ fetchAdminUserFull: vi.fn() }));
vi.mock('../lib/adminOverviewStats.js', () => ({ computeAdminOverviewStats: vi.fn(), computeOrdersSubmittedTrend: vi.fn() }));

import adminRouter from './admin.js';

describe('admin password-reset logging', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.userFindUnique.mockResolvedValue({ id: 'target-user', email: 'private-user@example.test', displayName: 'Private User', role: 'customer' });
    mocks.actor = { userId: 'admin-user', role: 'platform_admin' };
    mocks.createPasswordResetToken.mockResolvedValue('sensitive-reset-token');
    mocks.auditCreate.mockResolvedValue({ id: 'audit-1' });
    mocks.isEmailConfigured.mockReturnValue(true);
    vi.stubEnv('APP_URL', 'https://web.example.test');
  });

  it('does not expose the reset token, URL, or email in logs or audit metadata', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const app = express();
    app.use(express.json());
    app.use('/api/admin', adminRouter);
    try {
      const response = await request(app).post('/api/admin/users/target-user/reset-password-email');
      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Password reset requested');
      expect(JSON.stringify(response.body).includes('private-user@example.test')).toBe(false);
      expect(log.mock.calls.flat().join(' ')).toBe('');
      expect(mocks.auditCreate).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ metadata: { message: 'Admin triggered password reset request' } }),
      }));
      expect(JSON.stringify(mocks.auditCreate.mock.calls).includes('private-user@example.test')).toBe(false);
      expect(JSON.stringify(mocks.auditCreate.mock.calls).includes('sensitive-reset-token')).toBe(false);
    } finally {
      log.mockRestore();
    }
  });

  const post = (path: string, body: object = {}) => {
    const app = express();
    app.use(express.json());
    app.use('/api/admin', adminRouter);
    return request(app).post(`/api/admin${path}`).send(body);
  };

  it('sends the link to the person, and says so when nothing was sent', async () => {
    await post('/users/target-user/reset-password-email').expect(200);
    expect(mocks.sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: 'private-user@example.test' }));
    mocks.createPasswordResetToken.mockResolvedValue(null);
    await post('/users/target-user/reset-password-email').expect(429);
    mocks.isEmailConfigured.mockReturnValue(false);
    const res = await post('/users/target-user/reset-password-email').expect(503);
    expect(res.body.code).toBe('EMAIL_NOT_CONFIGURED');
    expect(mocks.auditCreate).toHaveBeenCalledTimes(1);
  });

  it('ends every session and open links when an admin sets a password', async () => {
    await post('/change-password', { userId: 'target-user', newPassword: 'long-enough-1' }).expect(200);
    expect(mocks.endTokens).toHaveBeenCalledWith('target-user', expect.anything());
    expect(mocks.endAllSessions).toHaveBeenCalledWith('target-user', expect.anything());
  });

  const send = async (method: 'put' | 'post' | 'delete', path: string, body: object = {}) => {
    const app = express();
    app.use(express.json());
    app.use('/api/admin', adminRouter);
    return (await request(app)[method](`/api/admin${path}`).send(body)).status;
  };
  const as = (role: string, target: string, userId = 'admin-user') => {
    mocks.actor = { userId, role };
    mocks.userFindUnique.mockImplementation(async ({ where }: { where: { id?: string } }) =>
      (where.id ? { id: where.id, role: target, email: 'old@example.test' } : null));
    mocks.userUpdate.mockResolvedValue({ id: 'target-user' });
  };

  it('lets support help customers, and nothing that leads to another account', async () => {
    as('support', 'customer');
    // The form of the admin panel sends the unchanged role and email along.
    expect(await send('put', '/users/target-user', { firstName: 'Sam', role: 'customer', email: 'old@example.test' })).toBe(200);
    expect(mocks.userUpdate.mock.calls[0][0].data).not.toHaveProperty('email');
    expect(await send('put', '/users/target-user', { role: 'support' })).toBe(403);
    expect(await send('put', '/users/target-user', { email: 'mine@example.test' })).toBe(403);
    expect(await send('post', '/change-password', { userId: 'target-user', newPassword: 'long-enough-1' })).toBe(403);
    as('support', 'platform_admin');
    expect(await send('put', '/users/target-user', { status: 'suspended' })).toBe(403);
    expect(mocks.userUpdate).toHaveBeenCalledTimes(1);
  });

  it('lets nobody raise their own role, or touch the owner', async () => {
    as('finance', 'finance');
    expect(await send('put', '/users/admin-user', { role: 'owner' })).toBe(403);
    as('platform_admin', 'platform_admin');
    expect(await send('put', '/users/admin-user', { role: 'owner' })).toBe(403);
    as('platform_admin', 'customer');
    expect(await send('put', '/users/target-user', { role: 'owner' })).toBe(403);
    expect(await send('put', '/users/target-user', { role: 'king' })).toBe(400);
    as('platform_admin', 'owner');
    expect(await send('post', '/change-password', { userId: 'target-user', newPassword: 'long-enough-1' })).toBe(403);
    expect(await send('delete', '/users/target-user')).toBe(403);
    expect(mocks.userUpdate).not.toHaveBeenCalled();
    expect(mocks.userDelete).not.toHaveBeenCalled();
  });

  it('lets a platform admin give a role and correct the sign-in email', async () => {
    as('platform_admin', 'customer');
    expect(await send('put', '/users/target-user', { role: 'support', email: 'New@Example.test' })).toBe(200);
    expect(mocks.userUpdate.mock.calls[0][0].data).toEqual({
      role: 'support', email: 'New@Example.test', normalizedEmail: 'new@example.test', isVerified: false,
    });
    expect(mocks.endAllSessions).toHaveBeenCalledWith('target-user', expect.anything());
    expect(mocks.endTokens).toHaveBeenCalledWith('target-user', expect.anything());
    expect(await send('put', '/users/target-user', { email: null })).toBe(400);
  });

  it('follows the same rules for many accounts at once', async () => {
    as('support', 'customer');
    mocks.userFindMany.mockResolvedValue([{ role: 'customer' }, { role: 'owner' }]);
    expect(await send('post', '/users/bulk', { ids: ['a', 'b'], action: 'suspend' })).toBe(403);
    as('platform_admin', 'customer');
    expect(await send('post', '/users/bulk', { ids: ['a', 'b'], action: 'delete' })).toBe(403);
    expect(mocks.userUpdate).not.toHaveBeenCalled();
    expect(mocks.userDelete).not.toHaveBeenCalled();
    mocks.userFindMany.mockResolvedValue([{ role: 'customer' }, { role: 'provider' }]);
    expect(await send('post', '/users/bulk', { ids: ['a', 'b'], action: 'suspend' })).toBe(200);
  });
});
