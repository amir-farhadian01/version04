import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  usernameHistory: { findUnique: vi.fn(), create: vi.fn(), upsert: vi.fn() },
  passwordResetToken: { updateMany: vi.fn() },
  webAuthnCredential: { deleteMany: vi.fn(), findMany: vi.fn() },
  $transaction: vi.fn(),
}));
const notice = vi.hoisted(() => vi.fn());
const compare = vi.hoisted(() => vi.fn());
const sessions = vi.hoisted(() => ({
  SESSION_TTL_MS: 604_800_000, startSession: vi.fn(), endSession: vi.fn(), endSessionOfToken: vi.fn(), endAllSessions: vi.fn(), endOtherSessions: vi.fn(), findSession: vi.fn(), renewSession: vi.fn(), isSessionLive: vi.fn(),
}));
const blacklist = vi.hoisted(() => ({ blacklistToken: vi.fn(), isTokenBlacklisted: vi.fn() }));

vi.mock('bcrypt', () => ({ default: { hash: async () => 'new-hash', compare } }));
vi.mock('google-auth-library', () => ({ OAuth2Client: class {} }));
vi.mock('../lib/db.js', () => ({ default: db }));
vi.mock('../lib/jwt.js', () => ({
  verifyAccessToken: (token: string) => {
    if (token !== 'live') throw new Error('expired');
    return { userId: 'me', email: 'me@example.test', role: 'customer', sid: 'phone' };
  },
}));
vi.mock('../lib/userSessions.js', () => sessions);
vi.mock('../lib/bus.js', () => ({ publish: vi.fn() }));
vi.mock('../lib/rateLimiter.js', () => ({ authLimiter: (_req: Request, _res: Response, next: NextFunction) => next() }));
vi.mock('../lib/tokenBlacklist.js', () => blacklist);
vi.mock('../lib/passwordResetEmail.js', () => ({
  isPasswordResetEmailReady: () => true, sendPasswordResetEmail: vi.fn(), sendEmailChangedNotice: notice,
}));
vi.mock('../lib/locationCache.js', () => ({ setUserLocation: vi.fn() }));

import authRouter from './auth.js';
import usersRouter from './users.js';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);

const me = { id: 'me', email: 'me@example.test', role: 'customer', status: 'active', password: 'old-hash', username: 'sam', displayName: 'Sam' };
type Where = { where: Record<string, unknown> };
const call = (method: 'get' | 'post' | 'put' | 'patch', path: string, token = 'live') =>
  request(app)[method](path).set('Authorization', `Bearer ${token}`);

beforeEach(() => {
  vi.resetAllMocks();
  blacklist.isTokenBlacklisted.mockResolvedValue(false);
  sessions.isSessionLive.mockResolvedValue(true);
  db.user.findUnique.mockImplementation(async ({ where }: Where) => (where.id === 'me' ? me : null));
  db.user.findFirst.mockResolvedValue(null);
  notice.mockResolvedValue(undefined);
  sessions.startSession.mockResolvedValue({ accessToken: 'new-access', refreshToken: 'new-refresh' });
  db.user.update.mockImplementation(async ({ data }: { data: object }) => ({ ...me, ...data }));
  db.usernameHistory.findUnique.mockResolvedValue(null);
  db.$transaction.mockImplementation(async (work: (tx: typeof db) => unknown) => work(db));
});

describe('the account of a signed-in person', () => {
  it('does not verify an account when its name is saved', async () => {
    await call('post', '/api/auth/update-profile').send({ displayName: 'Sam Two' }).expect(200);
    expect(db.user.update.mock.calls[0][0].data).toEqual({ displayName: 'Sam Two' });
  });

  it('accepts a name that somebody else has too', async () => {
    db.user.findUnique.mockImplementation(async ({ where }: Where) => (where.normalizedDisplayName ? { id: 'other' } : me));
    await call('put', '/api/auth/me').send({ displayName: 'Sara K' }).expect(200);
    expect(db.user.update.mock.calls[0][0].data).toEqual({ displayName: 'Sara K', firstName: 'Sara', lastName: 'K', normalizedDisplayName: null });
  });

  it('says whether there is a password, never the password', async () => {
    const res = await call('get', '/api/auth/me').expect(200);
    expect(res.body.hasPassword).toBe(true);
    expect(res.body).not.toHaveProperty('password');
  });

  it('saves a phone number in one spelling, refuses a taken one and can remove it', async () => {
    await call('put', '/api/auth/me/phone').send({ phone: '(416) 555-0100' }).expect(200);
    expect(db.user.update.mock.calls[0][0].data).toEqual({ phone: '+14165550100' });
    await call('put', '/api/auth/me/phone').send({ phone: '' }).expect(200);
    expect(db.user.update.mock.calls[1][0].data).toEqual({ phone: null });
    await call('put', '/api/auth/me/phone').send({ phone: 'call me' }).expect(400);
    db.user.findFirst.mockResolvedValue({ id: 'other' });
    await call('put', '/api/auth/me/phone').send({ phone: '416 555 0100' }).expect(409);
  });

  it('keeps the session when the current password is wrong', async () => {
    compare.mockResolvedValue(false);
    const res = await call('put', '/api/auth/me/password').send({ currentPassword: 'x', newPassword: 'long-enough-1' }).expect(400);
    expect(res.body.code).toBe('WRONG_PASSWORD');
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it('changes the password and gives this device a new session', async () => {
    compare.mockResolvedValue(true);
    const res = await call('put', '/api/auth/me/password').send({ currentPassword: 'old', newPassword: 'long-enough-1' }).expect(200);
    expect(res.body.accessToken).toBe('new-access');
    expect(db.user.update.mock.calls[0][0].data).toEqual({ password: 'new-hash' });
    expect(sessions.endAllSessions).toHaveBeenCalledWith('me', db);
    // A passkey that somebody else added is gone, and a reset link that was still open ends too.
    expect(db.webAuthnCredential.deleteMany).toHaveBeenCalledWith({ where: { userId: 'me' } });
    expect(db.passwordResetToken.updateMany.mock.calls[0][0].where).toMatchObject({ userId: 'me', usedAt: null });
    expect(sessions.startSession).toHaveBeenCalledTimes(1);
  });

  it('asks for the password before the email changes, ends reset links and tells the old address', async () => {
    const send = (body: object) => call('put', '/api/auth/me/email').send({ email: 'new@example.test', ...body });
    expect((await send({}).expect(400)).body.code).toBe('WRONG_PASSWORD');
    compare.mockResolvedValue(false);
    expect((await send({ currentPassword: 'x' }).expect(400)).body.code).toBe('WRONG_PASSWORD');
    expect(db.user.update).not.toHaveBeenCalled();
    compare.mockResolvedValue(true);
    await send({ currentPassword: 'old' }).expect(200);
    expect(db.user.update.mock.calls[0][0].data).toMatchObject({ email: 'new@example.test', isVerified: false });
    expect(db.passwordResetToken.updateMany).toHaveBeenCalledTimes(1);
    expect(notice).toHaveBeenCalledWith('me@example.test');
  });

  it('does not change the email of an account without a password', async () => {
    db.user.findUnique.mockImplementation(async ({ where }: Where) => (where.id ? { ...me, password: null } : null));
    const res = await call('put', '/api/auth/me/email').send({ email: 'new@example.test' }).expect(400);
    expect(res.body.code).toBe('NO_PASSWORD');
  });

  it('never changes a password without the current one', async () => {
    await call('put', '/api/users/me').send({ bio: 'Hi', password: 'long-enough-1' }).expect(200);
    expect(db.user.update.mock.calls[0][0].data).toEqual({ bio: 'Hi' });
    await call('post', '/api/users/me/change-password').send({}).expect(404);
  });
});

it('asks for the password before a passkey is added', async () => {
  compare.mockResolvedValue(false);
  for (const body of [{}, { currentPassword: 'wrong' }]) {
    expect((await call('post', '/api/auth/register-options').send(body).expect(400)).body.code).toBe('WRONG_PASSWORD');
  }
  expect(db.webAuthnCredential.findMany).not.toHaveBeenCalled();
});

describe('sign-out', () => {
  it('ends the session when the access token is live', async () => {
    await call('post', '/api/auth/logout').expect(200);
    expect(blacklist.blacklistToken).toHaveBeenCalledWith('live', 900);
    expect(sessions.endSession.mock.calls).toEqual([['me', 'phone']]);
    expect(sessions.endAllSessions).not.toHaveBeenCalled();
  });

  it('ends the session of the cookie when the access token has expired', async () => {
    const res = await call('post', '/api/auth/logout', 'expired').set('Cookie', 'refreshToken=mine').expect(200);
    expect(sessions.endSessionOfToken.mock.calls).toEqual([['mine']]);
    expect(sessions.endSession).not.toHaveBeenCalled();
    expect(res.headers['set-cookie'][0]).toMatch(/^refreshToken=;/);
  });

  it('touches nobody and no cookie when another website posts here', async () => {
    const res = await request(app).post('/api/auth/logout').expect(200);
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(sessions.endSessionOfToken).not.toHaveBeenCalled();
    sessions.endSessionOfToken.mockRejectedValue(new Error('jwt malformed'));
    await request(app).post('/api/auth/logout').set('Cookie', 'refreshToken=junk').expect(200);
  });

  it('signs out the other devices and keeps this one', async () => {
    sessions.endOtherSessions.mockResolvedValueOnce(true).mockResolvedValue(false);
    await call('post', '/api/auth/logout-others').expect(200);
    expect(sessions.endOtherSessions).toHaveBeenCalledWith('me', 'phone');
    // This device was signed out itself.
    await call('post', '/api/auth/logout-others').expect(401);
    await call('post', '/api/auth/logout-others', 'expired').expect(401);
  });
});

describe('usernames', () => {
  it('answers a guest whether a username is free', async () => {
    const res = await request(app).get('/api/users/validate-username?username=New Name').expect(200);
    expect(res.body).toEqual({ available: true, normalized: 'new-name' });
    db.user.findUnique.mockResolvedValue({ id: 'other' });
    expect((await request(app).get('/api/users/validate-username?username=sam')).body.available).toBe(false);
  });

  it('survives a username that is sent twice', async () => {
    const res = await request(app).get('/api/users/validate-username?username=a&username=b').expect(200);
    expect(res.body.available).toBe(false);
  });

  it('does not call the username of the person taken', async () => {
    db.user.findUnique.mockResolvedValue(me);
    db.usernameHistory.findUnique.mockResolvedValue({ userId: 'me' });
    expect((await call('get', '/api/users/validate-username?username=sam')).body.available).toBe(true);
  });

  it('changes a username that sign-up has already put in the history', async () => {
    await call('patch', '/api/users/username').send({ username: 'samira' }).expect(200);
    expect(db.usernameHistory.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { username: 'sam' }, update: expect.objectContaining({ userId: 'me', isActive: false }),
    }));
    expect(db.usernameHistory.create).toHaveBeenCalledTimes(1);
  });

  it('answers in plain words when somebody else was faster', async () => {
    db.$transaction.mockRejectedValue(Object.assign(new Error('Invalid prisma invocation'), { code: 'P2002' }));
    const res = await call('patch', '/api/users/username').send({ username: 'samira' }).expect(409);
    expect(res.body.error).toBe('Username already taken');
  });
});

it('refuses the token of a session that has ended, at once', async () => {
  sessions.isSessionLive.mockResolvedValue(false);
  const res = await call('get', '/api/auth/me');
  expect(res.status).toBe(401);
  expect(res.body.code).toBe('SESSION_ENDED');
});
