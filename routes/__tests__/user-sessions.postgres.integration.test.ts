// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import request from 'supertest';
import prisma from '../../lib/db.js';

vi.mock('../../lib/rateLimiter.js', () => ({ authLimiter: (_req: Request, _res: Response, next: NextFunction) => next() }));

import authRoutes from '../auth.js';
import gdprRoutes from '../gdpr.js';

// Opt-in, like orders.persistence: a disposable loopback database named cycle* only.
const isolatedTarget = (() => {
  try {
    const target = new URL(process.env.DATABASE_URL ?? '');
    return target.hostname === '127.0.0.1' && target.pathname.slice(1).startsWith('cycle');
  } catch {
    return false;
  }
})();
const describePostgres = process.env.RUN_POSTGRES_ORDER_SELECTION === '1' && isolatedTarget ? describe : describe.skip;

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/auth', authRoutes);
app.use('/api/auth', gdprRoutes);

describePostgres('Several devices of one person (PostgreSQL, opt-in disposable target only)', () => {
  const id = crypto.randomUUID();
  const email = `sessions-${id}@example.invalid`;
  const password = crypto.randomUUID();

  const signIn = async () => {
    const res = await request(app).post('/api/auth/login').send({ login: email, password }).expect(200);
    return { token: res.body.accessToken as string, cookie: String(res.headers['set-cookie']).split(';')[0] };
  };
  type Device = Awaited<ReturnType<typeof signIn>>;
  const renews = async (device: Device) => {
    const res = await request(app).post('/api/auth/refresh').set('Cookie', device.cookie);
    if (res.status === 200) device.cookie = String(res.headers['set-cookie']).split(';')[0];
    return res.status;
  };
  const post = (path: string, device: Device) => request(app).post(`/api/auth${path}`).set('Authorization', `Bearer ${device.token}`);

  beforeAll(async () => {
    await prisma.user.create({ data: {
      id, email, normalizedEmail: email, displayName: 'Synthetic Person', role: 'customer', password: await bcrypt.hash(password, 4),
      accountPreferences: { synthetic: true },
    } });
  });
  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { actorId: id } });
    await prisma.user.deleteMany({ where: { id } });
    await prisma.$disconnect();
  });

  it('keeps each device signed in until it is signed out', async () => {
    const [phone, laptop] = [await signIn(), await signIn()];
    expect([await renews(phone), await renews(laptop)]).toEqual([200, 200]);
    await post('/logout-others', phone).expect(200);
    expect([await renews(phone), await renews(laptop)]).toEqual([200, 401]);
    // The access token of the laptop still lives, but its session may not end another one.
    await post('/logout-others', laptop).expect(401);
    expect(await renews(phone)).toBe(200);
  });

  it('leaves one device signed in when two sign each other out at the same moment', async () => {
    const devices = [await signIn(), await signIn()];
    const answers = await Promise.all(devices.map((device) => post('/logout-others', device).then((res) => res.status)));
    expect(answers.sort()).toEqual([200, 401]);
    expect(await prisma.userSession.count({ where: { userId: id } })).toBe(1);
  });

  it('removes a passkey and a linked account with a new password', async () => {
    const phone = await signIn();
    await prisma.webAuthnCredential.create({ data: { userId: id, credentialID: id, credentialPublicKey: 'x', counter: 0 } });
    await prisma.user.update({ where: { id }, data: { googleId: `g-${id}` } });
    const { createPasswordResetToken } = await import('../../lib/passwordReset.js');
    const token = await createPasswordResetToken(id);
    await request(app).post('/api/auth/reset-password').send({ token, newPassword: password }).expect(200);
    expect(await prisma.webAuthnCredential.count({ where: { userId: id } })).toBe(0);
    expect((await prisma.user.findUniqueOrThrow({ where: { id } })).googleId).toBeNull();
    expect(await renews(phone)).toBe(401);
  });

  it('erases the details and every way in when the account is deleted', async () => {
    const [phone, laptop] = [await signIn(), await signIn()];
    await post('/gdpr/delete', phone).expect(200);
    expect(await prisma.user.findUnique({ where: { id } })).toMatchObject({
      displayName: 'Deleted User', password: null, accountPreferences: null, status: 'suspended',
    });
    expect([await renews(phone), await renews(laptop)]).toEqual([401, 401]);
    await request(app).post('/api/auth/login').send({ login: email, password }).expect(401);
  });
});
