import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  passwordCompare: vi.fn(),
  userFindUnique: vi.fn(),
  userFindFirst: vi.fn(),
  userCreate: vi.fn(),
  userUpdate: vi.fn(),
  usernameFindUnique: vi.fn(),
  usernameCreate: vi.fn(),
  verifyIdToken: vi.fn(),
  verifyApple: vi.fn(),
  consumeReset: vi.fn(),
  findSession: vi.fn(),
  renewSession: vi.fn(),
  endAllSessions: vi.fn(),
}));

vi.mock('bcrypt', () => ({ default: { hash: vi.fn().mockResolvedValue('password-hash'), compare: mocks.passwordCompare } }));
vi.mock('google-auth-library', () => ({ OAuth2Client: class { verifyIdToken = mocks.verifyIdToken; } }));
vi.mock('../lib/db.js', () => ({ default: {
  user: { findUnique: mocks.userFindUnique, findFirst: mocks.userFindFirst, create: mocks.userCreate, update: mocks.userUpdate },
  usernameHistory: { findUnique: mocks.usernameFindUnique, create: mocks.usernameCreate },
} }));
vi.mock('../lib/jwt.js', () => ({
  generateTokenPair: () => ({ accessToken: 'test-access-token', refreshToken: 'test-refresh-token' }),
  verifyRefreshToken: vi.fn(),
  signAccessToken: vi.fn(),
  verifyAccessToken: vi.fn(),
}));
vi.mock('../lib/userSessions.js', () => ({
  SESSION_TTL_MS: 604_800_000, startSession: async () => ({ accessToken: 'test-access-token', refreshToken: 'test-refresh-token' }),
  findSession: mocks.findSession, renewSession: mocks.renewSession, endAllSessions: mocks.endAllSessions,
}));
vi.mock('../lib/bus.js', () => ({ publish: vi.fn() }));
vi.mock('../lib/rateLimiter.js', () => ({ authLimiter: (_req: Request, _res: Response, next: NextFunction) => next() }));
vi.mock('../lib/tokenBlacklist.js', () => ({ blacklistToken: vi.fn(), isTokenBlacklisted: vi.fn().mockResolvedValue(false) }));
vi.mock('../lib/passwordReset.js', () => ({ createPasswordResetToken: vi.fn(), endPasswordResetTokens: vi.fn(), consumePasswordResetToken: mocks.consumeReset }));
vi.mock('../lib/appleIdentityToken.js', () => ({ verifyAppleIdentityToken: mocks.verifyApple }));

import authRouter from './auth.js';

function app() {
  const instance = express();
  instance.use(express.json());
  instance.use(cookieParser());
  instance.use('/api/auth', authRouter);
  return instance;
}

const existingUser = {
  id: 'existing-1', email: 'sara@example.test', displayName: 'Sara K', role: 'customer', status: 'active',
  password: 'hash', googleId: null, appleId: null, avatarUrl: null, username: 'sara-k', companyId: null,
  onboardingCompletedAt: new Date('2026-12-01T00:00:00Z'),
};

describe('sign-in and sign-up flows', () => {
  const env = { ...process.env };
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GOOGLE_CLIENT_ID = 'web-client.apps.googleusercontent.com';
    process.env.APPLE_CLIENT_ID = 'com.neighborly.app';
    mocks.passwordCompare.mockResolvedValue(false);
    mocks.userFindUnique.mockResolvedValue(null);
    mocks.userFindFirst.mockResolvedValue(null);
    mocks.usernameFindUnique.mockResolvedValue(null);
    mocks.usernameCreate.mockResolvedValue({});
    mocks.userUpdate.mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => ({ ...existingUser, id: where.id, ...data }));
    mocks.userCreate.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'new-1', companyId: null, status: 'active', onboardingCompletedAt: null, ...data,
    }));
  });
  afterEach(() => {
    process.env = { ...env };
    vi.unstubAllGlobals();
  });

  it('gives the same answer for an unknown account and a wrong password', async () => {
    const unknown = await request(app()).post('/api/auth/login').send({ login: 'nobody@example.test', password: 'whatever-1' });
    mocks.userFindUnique.mockResolvedValue(existingUser);
    const wrong = await request(app()).post('/api/auth/login').send({ login: 'sara@example.test', password: 'whatever-1' });
    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
    expect(wrong.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('signs in with a differently-cased email and returns the username', async () => {
    mocks.userFindUnique.mockImplementation(async ({ where }: { where: Record<string, string> }) =>
      where.normalizedEmail === 'sara@example.test' ? existingUser : null);
    mocks.passwordCompare.mockResolvedValue(true);
    const res = await request(app()).post('/api/auth/login').send({ login: '  Sara@Example.TEST ', password: 'correct-pass' });
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe('sara-k');
    expect(res.headers['set-cookie'][0]).toMatch(/refreshToken=/);
  });

  it('validates email and password strength on sign-up', async () => {
    const badEmail = await request(app()).post('/api/auth/register').send({ email: 'not-an-email', password: 'long-enough-1', firstName: 'A', lastName: 'B' });
    const weak = await request(app()).post('/api/auth/register').send({ email: 'a@example.test', password: 'short', firstName: 'A', lastName: 'B' });
    expect(badEmail.body.code).toBe('INVALID_EMAIL');
    expect(weak.body.code).toBe('WEAK_PASSWORD');
    expect(mocks.userCreate).not.toHaveBeenCalled();
  });

  it('stores a lower-cased email plus first and last name, and allows a shared display name', async () => {
    mocks.userFindUnique.mockImplementation(async ({ where }: { where: Record<string, string> }) =>
      where.normalizedDisplayName ? { id: 'someone-else' } : null);
    const res = await request(app()).post('/api/auth/register').send({
      email: 'New.Person@Example.test', password: 'long-enough-1', firstName: 'New', lastName: 'Person',
    });
    expect(res.status).toBe(201);
    expect(mocks.userCreate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({
      email: 'new.person@example.test', firstName: 'New', lastName: 'Person', displayName: 'New Person',
      normalizedDisplayName: null, role: 'customer',
    }) }));
  });

  it('refuses Google sign-in when no client ID is configured', async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    const res = await request(app()).post('/api/auth/google').send({ idToken: 'token' });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('GOOGLE_AUTH_NOT_CONFIGURED');
    expect(mocks.verifyIdToken).not.toHaveBeenCalled();
  });

  it('checks Google ID tokens against our own client IDs', async () => {
    process.env.GOOGLE_CLIENT_IDS = 'ios-client.apps.googleusercontent.com';
    mocks.verifyIdToken.mockRejectedValue(new Error('Wrong recipient'));
    const res = await request(app()).post('/api/auth/google').send({ idToken: 'foreign-token' });
    expect(res.status).toBe(401);
    expect(mocks.verifyIdToken).toHaveBeenCalledWith({
      idToken: 'foreign-token',
      audience: ['web-client.apps.googleusercontent.com', 'ios-client.apps.googleusercontent.com'],
    });
  });

  it('rejects a Google access token that was issued to another app', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ aud: 'evil-app', azp: 'evil-app', sub: '1', email: 'sara@example.test', email_verified: 'true' }) });
    vi.stubGlobal('fetch', fetchMock);
    const res = await request(app()).post('/api/auth/google').send({ accessToken: 'stolen' });
    expect(res.status).toBe(401);
    expect(mocks.userCreate).not.toHaveBeenCalled();
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });

  it('does not link a Google identity whose email is unverified', async () => {
    mocks.verifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'g-1', email: 'sara@example.test', email_verified: false }) });
    mocks.userFindUnique.mockImplementation(async ({ where }: { where: Record<string, string> }) =>
      where.normalizedEmail ? existingUser : null);
    const res = await request(app()).post('/api/auth/google').send({ idToken: 'token' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });

  it('does not link a Google identity to an email+password account', async () => {
    mocks.verifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'g-1', email: 'Sara@example.test', email_verified: true }) });
    mocks.userFindUnique.mockImplementation(async ({ where }: { where: Record<string, string> }) =>
      where.normalizedEmail ? existingUser : null);
    const res = await request(app()).post('/api/auth/google').send({ idToken: 'token' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('PASSWORD_ACCOUNT_EXISTS');
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });

  it('never auto-links a Google identity to an existing account by email', async () => {
    mocks.verifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'g-1', email: 'Sara@example.test', email_verified: true, name: 'Sara K' }) });
    mocks.userFindUnique.mockImplementation(async ({ where }: { where: Record<string, string> }) =>
      where.normalizedEmail ? { ...existingUser, password: null, appleId: 'a-9' } : null);
    const res = await request(app()).post('/api/auth/google').send({ idToken: 'token' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ACCOUNT_EXISTS');
    expect(mocks.userUpdate).not.toHaveBeenCalled();
    expect(mocks.userCreate).not.toHaveBeenCalled();
  });

  it('rotates the refresh token and refuses the old one afterwards', async () => {
    const session = { id: 'phone', userId: 'existing-1', user: existingUser };
    mocks.findSession.mockResolvedValue(session);
    mocks.renewSession.mockResolvedValueOnce({ accessToken: 'next-access', refreshToken: 'next-refresh' }).mockResolvedValue(null);
    const refresh = () => request(app()).post('/api/auth/refresh').set('Cookie', 'refreshToken=old-refresh');
    const res = await refresh();
    expect(res.body).toEqual({ accessToken: 'next-access' });
    expect(mocks.renewSession).toHaveBeenCalledWith(session, 'old-refresh');
    expect(String(res.headers['set-cookie'])).toContain('refreshToken=next-refresh');
    expect((await refresh()).status).toBe(401);
    mocks.findSession.mockResolvedValue(null);
    expect((await refresh()).status).toBe(401);
    mocks.findSession.mockResolvedValue({ ...session, user: { ...existingUser, status: 'suspended' } });
    expect((await refresh()).status).toBe(403);
  });

  it('checks the new password type and length on reset', async () => {
    const notString = await request(app()).post('/api/auth/reset-password').send({ token: 't', newPassword: { a: 1 } });
    const tooLong = await request(app()).post('/api/auth/reset-password').send({ token: 't', newPassword: 'x'.repeat(129) });
    expect(notString.status).toBe(400);
    expect(tooLong.body.code).toBe('WEAK_PASSWORD');
    expect(mocks.consumeReset).not.toHaveBeenCalled();
  });

  it('creates a new Google account with a generated username', async () => {
    mocks.verifyIdToken.mockResolvedValue({ getPayload: () => ({
      sub: 'g-2', email: 'leo@example.test', email_verified: true, given_name: 'Leo', family_name: 'Park', name: 'Leo Park',
    }) });
    const res = await request(app()).post('/api/auth/google').send({ idToken: 'token' });
    expect(res.status).toBe(201);
    const data = mocks.userCreate.mock.calls[0][0].data;
    expect(data).toMatchObject({ googleId: 'g-2', email: 'leo@example.test', firstName: 'Leo', lastName: 'Park', role: 'customer', isVerified: true });
    expect(data.username).toMatch(/^[a-z0-9-]{3,30}$/);
    expect(mocks.usernameCreate).toHaveBeenCalled();
    expect(res.body.needsOnboarding).toBe(true);
  });

  it('blocks suspended accounts from social sign-in', async () => {
    mocks.verifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'g-3', email: 'x@example.test', email_verified: true }) });
    mocks.userFindUnique.mockImplementation(async ({ where }: { where: Record<string, string> }) =>
      where.googleId ? { ...existingUser, status: 'suspended' } : null);
    const res = await request(app()).post('/api/auth/google').send({ idToken: 'token' });
    expect(res.status).toBe(403);
  });

  it('creates an Apple account with the name Apple sends on first sign-in', async () => {
    mocks.verifyApple.mockResolvedValue({ sub: 'a-1', email: 'relay@privaterelay.appleid.com', email_verified: 'true' });
    const res = await request(app()).post('/api/auth/apple').send({ identityToken: 'apple-token', fullName: { givenName: 'Mina', familyName: 'Rahimi' } });
    expect(res.status).toBe(201);
    expect(mocks.verifyApple).toHaveBeenCalledWith('apple-token', ['com.neighborly.app']);
    expect(mocks.userCreate.mock.calls[0][0].data).toMatchObject({ appleId: 'a-1', firstName: 'Mina', lastName: 'Rahimi', displayName: 'Mina Rahimi' });
  });

  it('reports which providers are ready without exposing secrets', async () => {
    process.env.APPLE_WEB_CLIENT_ID = 'com.neighborly.web';
    process.env.APPLE_CLIENT_IDS = 'com.neighborly.web';
    process.env.APPLE_WEB_REDIRECT_URI = 'https://example.test/auth/login';
    const res = await request(app()).get('/api/auth/providers');
    expect(res.body).toEqual({
      email: { enabled: true },
      google: { enabled: true, clientId: 'web-client.apps.googleusercontent.com' },
      apple: { enabled: true, nativeEnabled: true, clientId: 'com.neighborly.web', redirectUri: 'https://example.test/auth/login' },
    });
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.APPLE_CLIENT_ID;
    delete process.env.APPLE_CLIENT_IDS;
    const off = await request(app()).get('/api/auth/providers');
    expect(off.body.google.enabled).toBe(false);
    expect(off.body.apple.enabled).toBe(false);
  });
});
