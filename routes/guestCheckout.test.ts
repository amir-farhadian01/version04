import crypto from 'crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { Prisma } from '@prisma/client';

// The real router with mocked persistence.
const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn() },
  providerServicePackage: { findUnique: vi.fn(), findFirst: vi.fn() },
  order: { create: vi.fn(), findMany: vi.fn() },
  $transaction: vi.fn(),
  $queryRaw: vi.fn(),
}));
vi.hoisted(() => { process.env.JWT_SECRET = 'guest-checkout-test-secret-only'; });
vi.mock('../lib/db.js', () => ({ default: db, prisma: db }));

import guestRoutes, { createGuestTrackingToken, verifyGuestTrackingToken } from './guestCheckout.js';
import {
  eligiblePackageRow,
  lostBusinessEligibility,
  matchesWhere,
  type PackageRow,
} from '../tests/fixtures/eligibleBusinessFixture.js';

const app = express();
app.use(express.json());
app.use('/api/guest', guestRoutes);

const input = {
  servicePackageId: eligiblePackageRow().id,
  description: 'I need help fixing my kitchen sink faucet',
  contactName: 'Synthetic Guest',
  contactPhone: '+10000000000',
  contactEmail: 'guest@example.test',
  address: '1 Example Street',
};
type Account = {
  id: string; email: string; normalizedEmail: string | null; isGuest: boolean;
  password: string | null; googleId: string | null; appleId: string | null;
};
const account = (over: Partial<Account> = {}): Account => ({
  id: 'account-1', email: 'guest@example.test', normalizedEmail: 'guest@example.test',
  isGuest: false, password: 'hash', googleId: null, appleId: null, ...over,
});
const guestAccount = (over: Partial<Account> = {}) => account({ id: 'guest-1', isGuest: true, password: null, ...over });

let row: PackageRow;
let accounts: Account[];
const checkout = (over: object = {}) => request(app).post('/api/guest/checkout').send({ ...input, ...over });

beforeEach(() => {
  vi.resetAllMocks();
  row = eligiblePackageRow();
  accounts = [];
  db.$transaction.mockImplementation(async (callback: (tx: typeof db) => unknown) => callback(db));
  db.user.findUnique.mockImplementation(async ({ where }: { where: Record<string, unknown> }) =>
    accounts.find((candidate) => matchesWhere(candidate, where)) ?? null);
  db.user.findFirst.mockImplementation(async ({ where }: { where: { email: { equals: string } } }) =>
    accounts.find((candidate) => candidate.email.toLowerCase() === where.email.equals.toLowerCase()) ?? null);
  db.user.findMany.mockImplementation(async ({ where }: { where: { OR: [{ normalizedEmail: string }, { email: { equals: string } }] } }) =>
    accounts.filter((candidate) => candidate.normalizedEmail === where.OR[0].normalizedEmail
      || candidate.email.toLowerCase() === where.OR[1].email.equals));
  db.user.create.mockResolvedValue({ id: 'new-guest' });
  db.providerServicePackage.findUnique.mockImplementation(async ({ where }: { where: Record<string, unknown> }) =>
    (matchesWhere(row, where) ? row : null));
  db.providerServicePackage.findFirst.mockImplementation(async ({ where }: { where: Record<string, unknown> }) =>
    (matchesWhere(row, where) ? row : null));
  db.order.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
    id: 'order-1', createdAt: new Date('2026-12-01T12:00:00Z'), ...data,
  }));
});

function expectNothingCreated() {
  expect(db.user.create).not.toHaveBeenCalled();
  expect(db.order.create).not.toHaveBeenCalled();
}

describe('POST /api/guest/checkout', () => {
  it('creates a guest account and its order', async () => {
    const response = await checkout({ contactEmail: 'Guest@Example.test' });

    expect(response.status).toBe(201);
    expect(response.body.data.order).toMatchObject({ id: 'order-1', status: 'submitted' });
    expect(db.user.create.mock.calls[0][0].data).toMatchObject({
      email: 'guest@example.test', normalizedEmail: 'guest@example.test', isGuest: true, role: 'customer',
    });
    expect(db.order.create.mock.calls[0][0].data).toMatchObject({ customerId: 'new-guest', entryPoint: 'guest' });
    expect(verifyGuestTrackingToken(response.body.data.guestToken)).toBe('order-1');
  });

  it('adds the order to an existing guest account, with a token for the new order only', async () => {
    accounts = [guestAccount()];
    const response = await checkout();

    expect(response.status).toBe(201);
    expect(db.user.create).not.toHaveBeenCalled();
    expect(db.order.create.mock.calls[0][0].data.customerId).toBe('guest-1');
    expect(verifyGuestTrackingToken(response.body.data.guestToken)).toBe('order-1');
  });

  it.each<[string, Account, string]>([
    ['the same email', account(), 'guest@example.test'],
    ['another letter case', account(), 'GUEST@Example.test'],
    ['an older account without a normalised email', account({ email: 'Guest@Example.test', normalizedEmail: null }), 'guest@example.test'],
    ['another spelling of a Gmail address', account({ email: 'some.one@gmail.com', normalizedEmail: 'someone@gmail.com' }), 'someone+x@gmail.com'],
    ['a social sign-in account', account({ password: null, googleId: 'google-1' }), 'guest@example.test'],
    ['a guest account that has a password now', guestAccount({ password: 'hash' }), 'guest@example.test'],
  ])('refuses the email of a real account: %s', async (_name, existing, contactEmail) => {
    accounts = [existing];
    const response = await checkout({ contactEmail });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('SIGN_IN_REQUIRED');
    expect(response.body.error).toMatch(/sign in/i);
    expect(response.body).not.toHaveProperty('data');
    expectNothingCreated();
  });

  it('finds an older real account behind a guest account with the same normalised address', async () => {
    accounts = [
      guestAccount({ email: 'someone@gmail.com', normalizedEmail: 'someone@gmail.com' }),
      account({ email: 'some.one@gmail.com', normalizedEmail: null }),
    ];
    expect((await checkout({ contactEmail: 'some.one@gmail.com' })).status).toBe(409);
    expectNothingCreated();
  });

  it('gives both of two simultaneous first requests their order', async () => {
    db.user.create.mockImplementationOnce(async () => {
      accounts = [guestAccount()];
      throw new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'test' });
    });
    expect((await checkout()).status).toBe(201);
    expect(db.order.create).toHaveBeenCalledTimes(1);
    expect(db.order.create.mock.calls[0][0].data.customerId).toBe('guest-1');
  });

  it('gives the same answer when the phone number belongs to another account', async () => {
    db.user.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'test' }));
    const response = await checkout();

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('SIGN_IN_REQUIRED');
    expect(db.order.create).not.toHaveBeenCalled();
  });

  it.each<[string, (target: PackageRow) => void]>([
    ['switched off', (target) => { target.isActive = false; }],
    ['archived', (target) => { target.archivedAt = new Date(); }],
  ])('does not offer a package that is %s', async (_name, change) => {
    change(row);
    expect((await checkout()).status).toBe(404);
    expectNothingCreated();
  });

  it.each(lostBusinessEligibility)('refuses when %s', async (_name, change) => {
    change(row);
    const response = await checkout();

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('PROVIDER_NOT_ELIGIBLE');
    expectNothingCreated();
  });

  it('rejects invalid input', async () => {
    const response = await checkout({ contactEmail: 'not-an-email', contactPhone: '123' });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Validation failed');
  });
});

describe('GET /api/guest/orders/:token', () => {
  it('asks for the one guest order of the token and only for the fields to follow it', async () => {
    db.order.findMany.mockResolvedValue([{ id: 'order-1', status: 'submitted' }]);
    const response = await request(app).get(`/api/guest/orders/${createGuestTrackingToken('order-1')}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([{ id: 'order-1', status: 'submitted' }]);
    const query = db.order.findMany.mock.calls[0][0];
    expect(query.where).toEqual({ id: 'order-1', entryPoint: 'guest' });
    expect(query).not.toHaveProperty('include');
    expect(Object.keys(query.select).sort()).toEqual(
      ['createdAt', 'description', 'id', 'matchedPackage', 'scheduledAt', 'status']);
  });

  it('no longer accepts a token issued for a whole account', async () => {
    const payload = Buffer.from(`guest-1:${Date.now() + 60_000}`).toString('base64url');
    const signature = crypto.createHmac('sha256', process.env.JWT_SECRET!).update(payload).digest('base64url');
    const response = await request(app).get(`/api/guest/orders/${payload}.${signature}`);

    expect(response.status).toBe(400);
    expect(db.order.findMany).not.toHaveBeenCalled();
  });

  it('rejects a token without a signature', async () => {
    expect((await request(app).get('/api/guest/orders/abc')).status).toBe(400);
  });
});

describe('Guest tracking token security', () => {
  it('round-trips a valid signed token', () => {
    const now = Date.parse('2026-08-26T00:00:00Z');
    expect(verifyGuestTrackingToken(createGuestTrackingToken('order-1', now), now)).toBe('order-1');
  });

  it('rejects a tampered token', () => {
    const [payload, signature] = createGuestTrackingToken('order-1').split('.');
    const forgedPayload = Buffer.from('order:order-2:9999999999999').toString('base64url');
    expect(verifyGuestTrackingToken(`${forgedPayload}.${signature}`)).toBeNull();
    expect(payload).not.toBe(forgedPayload);
  });

  it('rejects an expired token', () => {
    const issuedAt = Date.parse('2026-08-01T00:00:00Z');
    const token = createGuestTrackingToken('order-1', issuedAt);
    expect(verifyGuestTrackingToken(token, issuedAt + 8 * 24 * 60 * 60 * 1000)).toBeNull();
  });
});
