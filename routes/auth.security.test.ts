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
  credentialFindMany: vi.fn(),
  credentialFindUnique: vi.fn(),
  credentialCreate: vi.fn(),
  credentialUpdate: vi.fn(),
  generateRegistrationOptions: vi.fn(),
  verifyRegistrationResponse: vi.fn(),
  generateAuthenticationOptions: vi.fn(),
  verifyAuthenticationResponse: vi.fn(),
  createPasswordResetToken: vi.fn(),
  sendEmail: vi.fn(),
  isSessionLive: vi.fn(),
  isEmailConfigured: vi.fn(),
}));

vi.mock('bcrypt', () => ({ default: { hash: vi.fn().mockResolvedValue('password-hash'), compare: mocks.passwordCompare } }));
vi.mock('google-auth-library', () => ({ OAuth2Client: class { verifyIdToken = vi.fn(); } }));
vi.mock('@simplewebauthn/server', () => ({
  generateRegistrationOptions: mocks.generateRegistrationOptions,
  verifyRegistrationResponse: mocks.verifyRegistrationResponse,
  generateAuthenticationOptions: mocks.generateAuthenticationOptions,
  verifyAuthenticationResponse: mocks.verifyAuthenticationResponse,
}));
vi.mock('../lib/db.js', () => ({ default: {
  user: {
    findUnique: mocks.userFindUnique,
    findFirst: mocks.userFindFirst,
    create: mocks.userCreate,
    update: mocks.userUpdate,
  },
  usernameHistory: { findUnique: mocks.usernameFindUnique, create: mocks.usernameCreate },
  webAuthnCredential: {
    findMany: mocks.credentialFindMany,
    findUnique: mocks.credentialFindUnique,
    create: mocks.credentialCreate,
    update: mocks.credentialUpdate,
  },
} }));
vi.mock('../lib/jwt.js', () => ({
  generateTokenPair: () => ({ accessToken: 'test-access-token', refreshToken: 'test-refresh-token' }),
  verifyRefreshToken: vi.fn(),
  signAccessToken: vi.fn(),
  verifyAccessToken: () => ({ userId: 'session-user', email: 'session@example.test', role: 'customer', sid: 'device' }),
}));
vi.mock('../lib/userSessions.js', () => ({ SESSION_TTL_MS: 604_800_000, isSessionLive: mocks.isSessionLive, startSession: async () => ({ accessToken: 'test-access-token', refreshToken: 'test-refresh-token' }) }));
vi.mock('../lib/bus.js', () => ({ publish: vi.fn() }));
vi.mock('../lib/rateLimiter.js', () => ({ authLimiter: (_req: Request, _res: Response, next: NextFunction) => next() }));
vi.mock('../lib/tokenBlacklist.js', () => ({ blacklistToken: vi.fn(), isTokenBlacklisted: vi.fn().mockResolvedValue(false) }));
vi.mock('../lib/passwordReset.js', () => ({
  createPasswordResetToken: mocks.createPasswordResetToken,
  consumePasswordResetToken: vi.fn(),
  endPasswordResetTokens: vi.fn(),
  PASSWORD_RESET_TTL_MS: 15 * 60 * 1000,
}));
vi.mock('../lib/emailSender.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/emailSender.js')>()),
  sendEmail: mocks.sendEmail,
  isEmailConfigured: mocks.isEmailConfigured,
}));
vi.mock('../lib/username.js', () => ({
  normalizeUsername: (value: string) => value,
  isValidUsername: () => true,
  generateUsername: () => 'new-user',
  suggestUsername: (value: string) => `${value}-2`,
}));
vi.mock('../lib/appleIdentityToken.js', () => ({ verifyAppleIdentityToken: vi.fn() }));

import authRouter from './auth.js';
import { EmailError } from '../lib/emailSender.js';

function app() {
  const instance = express();
  instance.use(express.json());
  instance.use(cookieParser());
  instance.use((req, _res, next) => {
    (req as Request & { rpID?: string }).rpID = 'example.test';
    (req as Request & { origin?: string }).origin = 'https://example.test';
    next();
  });
  instance.use('/api/auth', authRouter);
  return instance;
}

describe('authentication security boundaries', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.passwordCompare.mockResolvedValue(false);
    mocks.userFindUnique.mockResolvedValue(null);
    mocks.userFindFirst.mockResolvedValue(null);
    mocks.usernameFindUnique.mockResolvedValue(null);
    mocks.usernameCreate.mockResolvedValue({});
    mocks.userUpdate.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'user-1', ...data }));
    mocks.userCreate.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'user-1', companyId: null, avatarUrl: null, username: 'new-user', status: 'active', ...data,
    }));
    mocks.credentialFindMany.mockResolvedValue([]);
    mocks.createPasswordResetToken.mockResolvedValue('sensitive-reset-token');
    mocks.sendEmail.mockResolvedValue(undefined);
    mocks.isEmailConfigured.mockReturnValue(true);
    vi.stubEnv('APP_URL', 'https://web.example.test/');
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([null, new Date('2026-11-01T12:00:00Z')])('reports server onboarding state after password login: %s', async (completedAt) => {
    mocks.userFindUnique.mockResolvedValue({
      id: 'user-1', email: 'user@example.test', displayName: 'Test User', role: 'customer',
      status: 'active', password: 'private-password-hash', onboardingCompletedAt: completedAt,
    });
    mocks.passwordCompare.mockResolvedValue(true);
    const response = await request(app()).post('/api/auth/login').send({ login: 'user@example.test', password: 'password-123' });
    expect(response.status).toBe(200);
    expect(response.body.needsOnboarding).toBe(completedAt === null);
    expect(response.body.user.onboardingCompletedAt).toBe(completedAt?.toISOString() ?? null);
    expect(response.body.user.onboardingCompleted).toBe(completedAt !== null);
    expect(response.body.user).not.toHaveProperty('password');
    expect(response.body.user.role).toBe('customer');
  });

  it('never assigns a client-supplied privileged role during public registration', async () => {
    const response = await request(app()).post('/api/auth/register').send({
      email: 'new-user@example.test', password: 'password-123', displayName: 'New User', role: 'platform_admin',
    });
    expect(response.status).toBe(201);
    expect(mocks.userCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ role: 'customer', isVerified: false }),
    }));
    expect(response.body.user.role).toBe('customer');
  });

  it('never authenticates a client-supplied email as a Google identity', async () => {
    const response = await request(app()).post('/api/auth/google').send({
      email: 'victim@example.test', name: 'Victim User',
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Google idToken or accessToken is required');
    expect(mocks.userFindUnique).not.toHaveBeenCalled();
    expect(mocks.userCreate).not.toHaveBeenCalled();
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });

  it('requires authentication before issuing WebAuthn registration options', async () => {
    const response = await request(app()).post('/api/auth/register-options').send({
      userId: 'victim-user', email: 'victim@example.test',
    });
    expect(response.status).toBe(401);
    expect(mocks.generateRegistrationOptions).not.toHaveBeenCalled();
  });

  it('binds WebAuthn registration to the session user and consumes its challenge once', async () => {
    mocks.userFindUnique.mockResolvedValue({ id: 'session-user', email: 'session@example.test', role: 'customer' });
    mocks.generateRegistrationOptions.mockResolvedValue({ challenge: 'registration-challenge' });
    mocks.verifyRegistrationResponse.mockResolvedValue({
      verified: true,
      registrationInfo: { credential: { id: 'credential-id', publicKey: new Uint8Array([1, 2]), counter: 0 } },
    });
    mocks.credentialCreate.mockResolvedValue({});
    mocks.isSessionLive.mockResolvedValue(true);

    const options = await request(app()).post('/api/auth/register-options')
      .set('authorization', 'Bearer session-token').send({ userId: 'victim-user', email: 'victim@example.test' });
    expect(options.status).toBe(200);
    const cookie = options.headers['set-cookie'][0].split(';')[0];

    // Signed out, or a new password, after the options were asked for.
    mocks.isSessionLive.mockResolvedValueOnce(false);
    const ended = await request(app()).post('/api/auth/verify-registration')
      .set('authorization', 'Bearer session-token').set('cookie', cookie).send({ body: { response: { transports: [] } } });
    expect(ended.status).toBe(401);
    expect(mocks.credentialCreate).not.toHaveBeenCalled();

    const first = await request(app()).post('/api/auth/verify-registration')
      .set('authorization', 'Bearer session-token').set('cookie', cookie)
      .send({ userId: 'victim-user', body: { response: { transports: [] } } });
    expect(first.status).toBe(200);
    expect(mocks.credentialCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ userId: 'session-user' }),
    }));

    const replay = await request(app()).post('/api/auth/verify-registration')
      .set('authorization', 'Bearer session-token').set('cookie', cookie)
      .send({ userId: 'victim-user', body: { response: { transports: [] } } });
    expect(replay.status).toBe(400);
    expect(replay.body.code).toBe('INVALID_CHALLENGE');
    expect(mocks.verifyRegistrationResponse).toHaveBeenCalledTimes(1);
  });

  it('rejects a WebAuthn credential owned by a different user than the challenge', async () => {
    mocks.userFindUnique.mockResolvedValue({ id: 'victim-user', email: 'victim@example.test', role: 'customer' });
    mocks.credentialFindMany.mockResolvedValue([{ credentialID: 'victim-credential', transports: null }]);
    mocks.generateAuthenticationOptions.mockResolvedValue({ challenge: 'authentication-challenge' });
    mocks.credentialFindUnique.mockResolvedValue({
      id: 'credential-row', userId: 'attacker-user', credentialID: 'attacker-credential',
      credentialPublicKey: Buffer.from([1]).toString('base64'), counter: BigInt(0),
    });

    const options = await request(app()).post('/api/auth/login-options').send({ email: 'victim@example.test' });
    const cookie = options.headers['set-cookie'][0].split(';')[0];
    const response = await request(app()).post('/api/auth/verify-login')
      .set('cookie', cookie).send({ body: { id: 'attacker-credential' } });
    expect(response.status).toBe(401);
    expect(response.body.code).toBe('CREDENTIAL_OWNER_MISMATCH');
    expect(mocks.verifyAuthenticationResponse).not.toHaveBeenCalled();
  });

  it('does not log reset tokens, reset URLs, or the account email', async () => {
    mocks.userFindUnique.mockResolvedValue({ id: 'user-1', email: 'private-user@example.test', password: 'hash' });
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      const response = await request(app()).post('/api/auth/forgot-password')
        .send({ email: 'private-user@example.test' });
      expect(response.status).toBe(200);
      const output = log.mock.calls.flat().join(' ');
      expect(output).not.toContain('sensitive-reset-token');
      expect(output).not.toContain('private-user@example.test');
      expect(output).not.toContain('reset-password');
    } finally {
      log.mockRestore();
    }
  });

  const forgot = (email: string) => request(app()).post('/api/auth/forgot-password').send({ email });

  it('emails a working reset link to the account owner', async () => {
    mocks.userFindUnique.mockResolvedValue({ id: 'user-1', email: 'private-user@example.test', password: 'hash' });
    const response = await forgot('private-user@example.test');
    expect(response.status).toBe(200);
    await vi.waitFor(() => expect(mocks.sendEmail).toHaveBeenCalledTimes(1));
    expect(mocks.sendEmail).toHaveBeenCalledWith(expect.objectContaining({
      purpose: 'password_reset',
      to: 'private-user@example.test',
      text: expect.stringContaining('https://web.example.test/auth/reset-password?token=sensitive-reset-token'),
    }));
    expect(JSON.stringify(response.body)).not.toContain('sensitive-reset-token');
  });

  it('gives the same answer for unknown accounts and for a failed send', async () => {
    const unknown = await forgot('nobody@example.test');
    expect(mocks.sendEmail).not.toHaveBeenCalled();

    mocks.userFindUnique.mockResolvedValue({ id: 'user-1', email: 'private-user@example.test', password: 'hash' });
    mocks.sendEmail.mockRejectedValue(new EmailError('EMAIL_DELIVERY_FAILED'));
    const failed = await forgot('private-user@example.test');
    await vi.waitFor(() => expect(mocks.sendEmail).toHaveBeenCalledTimes(1));
    expect([failed.status, failed.body]).toEqual([unknown.status, unknown.body]);
  });

  it.each([
    ['the provider settings are missing', false, 'https://web.example.test'],
    ['APP_URL is still the placeholder', true, 'MY_APP_URL'],
  ])('reports that reset emails are unavailable, before any account lookup, when %s', async (_case, configured, appUrl) => {
    mocks.isEmailConfigured.mockReturnValue(configured);
    vi.stubEnv('APP_URL', appUrl);
    const response = await forgot('private-user@example.test');
    expect(response.status).toBe(503);
    expect(response.body.code).toBe('EMAIL_NOT_CONFIGURED');
    expect(mocks.userFindUnique).not.toHaveBeenCalled();
    expect(mocks.userFindFirst).not.toHaveBeenCalled();
  });
});
