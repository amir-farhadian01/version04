import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { MatchAttemptStatus, OrderStatus, QuoteStatus } from '@prisma/client';

// BOOKING-ELIG-002: real routers and real authentication, mocked persistence.
// The package mock applies the query's own conditions to the fixture, so a rule
// that is missing from the query shows up as a booking that should have failed.
const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), count: vi.fn() },
  company: { count: vi.fn(), findUniqueOrThrow: vi.fn() },
  staffSlotBlock: { findFirst: vi.fn(async (): Promise<{ id: string } | null> => null) },
  order: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), count: vi.fn() },
  providerServicePackage: { findFirst: vi.fn(), findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), count: vi.fn() },
  serviceCatalog: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn() },
  offerMatchAttempt: { findUnique: vi.fn(), findMany: vi.fn(), updateMany: vi.fn() },
  bookingTimeProposal: { updateMany: vi.fn(async () => ({ count: 0 })) },
  jobRecord: { upsert: vi.fn() },
  notification: { createMany: vi.fn() },
  auditLog: { create: vi.fn() },
  quote: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  orderContract: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  contractVersion: { findFirst: vi.fn(), create: vi.fn() },
  contractEvent: { create: vi.fn() },
  $queryRaw: vi.fn(),
  $transaction: vi.fn(),
}));

vi.hoisted(() => {
  process.env.JWT_SECRET = 'cycle4-test-access-secret-only';
  process.env.JWT_REFRESH_SECRET = 'cycle4-test-refresh-secret-only';
});

vi.mock('../../lib/db.js', () => ({ default: db, prisma: db }));
vi.mock('../../lib/bus.js', () => ({ publish: vi.fn() }));
vi.mock('../../lib/tokenBlacklist.js', () => ({ isTokenBlacklisted: async () => false }));
vi.mock('../../lib/locationCache.js', () => ({ setOrderLocation: vi.fn() }));
vi.mock('../../lib/workspaceAccess.js', () => ({
  assertWorkspaceCrmAccess: vi.fn(),
  assertWorkspaceMember: vi.fn(),
  WorkspaceAccessError: class WorkspaceAccessError extends Error {},
}));
vi.mock('../../lib/orderSnapshot.js', () => ({
  snapshotSchemaForOrder: async () => ({ fields: [{ id: 'size', type: 'text' }] }),
  withOrderTraceIds: (schema: unknown) => schema,
}));
vi.mock('../../lib/orderPhotosForValidate.js', () => ({
  photosJsonToUploadRows: () => ({ ok: true, rows: [] }),
}));
vi.mock('../../lib/serviceQuestionnaireValidate.js', () => ({
  validateServiceAnswers: () => ({ valid: true, errors: {} }),
}));
vi.mock('../../lib/matching/roundRobin.js', () => ({
  expireStaleAttempts: async () => ({ expiredCount: 0, replaced: 0 }),
  roundRobinInviteOffer: vi.fn(),
  RoundRobinValidationError: class RoundRobinValidationError extends Error {},
}));

import ordersRoutes from '../orders.js';
import quotesRoutes from '../quotes.js';
import { signAccessToken } from '../../lib/jwt.js';
import { publish } from '../../lib/bus.js';

const app = express();
app.use(express.json());
app.use('/api/orders', ordersRoutes);
app.use('/api/quotes', quotesRoutes);

const auth = (userId: string, role: string) =>
  `Bearer ${signAccessToken({ userId, role, email: `${userId}@example.test` })}`;
const asCustomer = auth('customer-a', 'customer');
const asProvider = auth('provider-a', 'provider');

const eligibleRow = () => ({
  id: 'package-1',
  providerId: 'provider-a',
  workspaceId: 'workspace-1',
  serviceCatalogId: 'catalog-1',
  bookingMode: 'quote_first',
  maxDailyBookings: 5,
  isActive: true,
  archivedAt: null as Date | null,
  workspace: { id: 'workspace-1', kycStatus: 'verified' },
  provider: { id: 'provider-a', isVerified: true, status: 'active' },
});
type Row = ReturnType<typeof eligibleRow>;
let row: Row;

/** Applies the plain equality conditions of a Prisma `where` to the fixture. */
function matches(value: unknown, where: Record<string, unknown>): boolean {
  const record = value as Record<string, unknown>;
  return Object.entries(where).every(([key, expected]) =>
    expected !== null && typeof expected === 'object'
      ? matches(record[key], expected as Record<string, unknown>)
      : record[key] === expected);
}

const lostEligibility: Array<[string, (target: Row) => void]> = [
  ['the package was switched off', (target) => { target.isActive = false; }],
  ['the package was archived', (target) => { target.archivedAt = new Date(); }],
  ['the business verification is pending', (target) => { target.workspace.kycStatus = 'pending'; }],
  ['the business verification was rejected', (target) => { target.workspace.kycStatus = 'rejected'; }],
  ['the provider is no longer verified', (target) => { target.provider.isVerified = false; }],
  ['the provider account is suspended', (target) => { target.provider.status = 'suspended'; }],
];

const matchedParty = {
  matchedProviderId: 'provider-a',
  matchedWorkspaceId: 'workspace-1',
  matchedPackageId: 'package-1' as string | null,
};
const baseOrder = {
  id: 'order-1',
  customerId: 'customer-a',
  serviceCatalogId: 'catalog-1',
  description: 'Clean the whole apartment before the weekend.',
  address: '1 Example Street',
  scheduleFlexibility: 'asap',
  scheduledAt: null as Date | null,
  answers: {},
  photos: [],
  createdAt: new Date('2026-12-01T12:00:00Z'),
  updatedAt: new Date('2026-12-01T12:00:00Z'),
};

function expectRefused(response: request.Response) {
  expect(response.status).toBe(409);
  expect(response.body.code).toBe('PROVIDER_NOT_ELIGIBLE');
  expect(response.body.message).toMatch(/not available/i);
  expect(publish).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.resetAllMocks();
  row = eligibleRow();
  db.order.findUniqueOrThrow.mockResolvedValue({ id: 'order-1', scheduledAt: null });
  db.user.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => ({
    role: where.id.startsWith('provider') ? 'provider' : 'customer',
  }));
  db.$transaction.mockImplementation(async (callback: (tx: typeof db) => unknown) => callback(db));
  db.providerServicePackage.findFirst.mockImplementation(
    async ({ where }: { where: Record<string, unknown> }) => (matches(row, where) ? row : null),
  );
  db.providerServicePackage.findUnique.mockImplementation(async () => row);
  db.providerServicePackage.count.mockResolvedValue(0);
  db.company.count.mockImplementation(
    async ({ where }: { where: Record<string, unknown> }) => (matches(row.workspace, where) ? 1 : 0),
  );
  db.user.count.mockImplementation(
    async ({ where }: { where: Record<string, unknown> }) => (matches(row.provider, where) ? 1 : 0),
  );
  db.serviceCatalog.findUnique.mockResolvedValue({ lockedBookingMode: null });
});

describe('POST /api/orders/:id/select-provider', () => {
  const select = () => request(app)
    .post('/api/orders/order-1/select-provider')
    .set('Authorization', asCustomer)
    .send({ attemptId: 'attempt-1' });

  beforeEach(() => {
    db.order.findUnique.mockResolvedValue({ ...baseOrder, status: OrderStatus.matching });
    db.order.updateMany.mockResolvedValue({ count: 1 });
    db.order.count.mockResolvedValue(0);
    db.offerMatchAttempt.findUnique.mockResolvedValue({
      id: 'attempt-1', offerId: 'order-1', packageId: 'package-1', providerId: 'provider-a',
      workspaceId: 'workspace-1', status: MatchAttemptStatus.accepted,
    });
    db.offerMatchAttempt.findMany.mockResolvedValue([{ id: 'attempt-2' }]);
    db.offerMatchAttempt.updateMany.mockResolvedValue({ count: 1 });
  });

  describe.each([
    ['a flexible order', { scheduleFlexibility: 'asap', scheduledAt: null }],
    ['a fixed-time order', { scheduleFlexibility: 'specific', scheduledAt: new Date('2030-06-10T15:00:00Z') }],
  ])('%s', (_kind, schedule) => {
    beforeEach(() => {
      db.order.findUnique.mockResolvedValue({ ...baseOrder, ...schedule, status: OrderStatus.matching });
    });

    it.each(lostEligibility)('is refused and nothing changes when %s', async (_label, change) => {
      change(row);

      expectRefused(await select());
      expect(db.order.updateMany).not.toHaveBeenCalled();
      expect(db.offerMatchAttempt.updateMany).not.toHaveBeenCalled();
      expect(db.jobRecord.upsert).not.toHaveBeenCalled();
      expect(db.auditLog.create).not.toHaveBeenCalled();
    });

    it('is booked with an eligible business', async () => {
      const response = await select();

      expect(response.status).toBe(200);
      expect(db.order.updateMany).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ status: OrderStatus.contracted, matchedProviderId: 'provider-a' }),
      }));
    });
  });
});

describe('POST /api/orders/:id/confirm-booking', () => {
  const confirm = (body: object = { packageId: 'package-1' }, as = asCustomer) => request(app)
    .post('/api/orders/order-1/confirm-booking').set('Authorization', as).send(body);
  const nothingSaved = () => {
    expect(db.jobRecord.upsert).not.toHaveBeenCalled();
    expect(db.auditLog.create).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  };
  let status: OrderStatus;

  beforeEach(() => {
    status = OrderStatus.matched;
    db.order.findUnique.mockImplementation(async () => ({ ...baseOrder, ...matchedParty, status }));
    db.order.updateMany.mockImplementation(async ({ where, data }: { where: Record<string, unknown>; data: { status: OrderStatus } }) => {
      if (!matches({ ...baseOrder, ...matchedParty, status }, where)) return { count: 0 };
      status = data.status;
      return { count: 1 };
    });
    db.$transaction.mockImplementation(async (callback: (tx: typeof db) => unknown) => {
      const before = status;
      try {
        return await callback(db);
      } catch (error) {
        status = before;
        throw error;
      }
    });
  });

  it('confirms the business that was matched', async () => {
    const response = await confirm();
    expect(response.status).toBe(200);
    expect(response.body.order.status).toBe(OrderStatus.contracted);
    expect(db.jobRecord.upsert).toHaveBeenCalledTimes(1);
    expect(db.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('is only for the customer, not for the matched business', async () => {
    expect((await confirm({ packageId: 'package-1' }, asProvider)).status).toBe(403);
    expect(status).toBe(OrderStatus.matched);
    nothingSaved();
  });

  it.each(lostEligibility)('is refused and the match stays open when %s', async (_label, change) => {
    change(row);
    expectRefused(await confirm());
    expect(status).toBe(OrderStatus.matched);
    nothingSaved();
  });

  it('does not confirm another match than the one the customer saw', async () => {
    const response = await confirm({ packageId: 'package-2' });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('ORDER_CHANGED');
    expect(status).toBe(OrderStatus.matched);
    nothingSaved();
  });

  it('needs the package the customer saw', async () => {
    expect((await confirm({})).status).toBe(400);
    nothingSaved();
  });

  it.each([OrderStatus.draft, OrderStatus.matching, OrderStatus.contracted, OrderStatus.in_progress, OrderStatus.cancelled])(
    'does nothing for an order that is %s', async (other) => {
      status = other;
      expect((await confirm()).status).toBe(400);
      expect(status).toBe(other);
      nothingSaved();
    });
});

describe('room at a fixed time', () => {
  const at = new Date('2030-06-10T15:00:30Z');
  const team = {
    name: 'Workspace', ownerId: 'owner-a',
    members: [{ userId: 'staff-a', role: 'staff' }, { userId: 'provider-a', role: 'admin' }, { userId: 'client-a', role: 'client' }],
  };
  const doors = [
    ['select-provider', OrderStatus.matching, { attemptId: 'attempt-1' }],
    ['confirm-booking', OrderStatus.matched, { packageId: 'package-1' }],
  ] as const;

  describe.each(doors)('%s', (path, status, body) => {
    const book = () => request(app).post(`/api/orders/order-1/${path}`).set('Authorization', asCustomer).send(body);
    let schedule: { scheduleFlexibility: string; scheduledAt: Date | null };

    beforeEach(() => {
      schedule = { scheduleFlexibility: 'specific', scheduledAt: at };
      db.order.findUnique.mockImplementation(async () => ({ ...baseOrder, ...matchedParty, ...schedule, status, matchedWorkspace: team }));
      db.order.updateMany.mockResolvedValue({ count: 1 });
      db.order.count.mockResolvedValue(0);
      db.order.findFirst.mockResolvedValue(null);
      db.offerMatchAttempt.findUnique.mockResolvedValue({
        id: 'attempt-1', offerId: 'order-1', packageId: 'package-1', providerId: 'provider-a',
        workspaceId: 'workspace-1', status: MatchAttemptStatus.accepted,
      });
      db.offerMatchAttempt.findMany.mockResolvedValue([]);
      db.offerMatchAttempt.updateMany.mockResolvedValue({ count: 1 });
    });

    it.each([
      ['the day is full', () => db.order.count.mockResolvedValue(5)],
      ['the same minute is taken', () => db.order.findFirst.mockResolvedValue({ id: 'order-2' })],
    ])('refuses when %s', async (_name, fill) => {
      fill();
      const response = await book();
      expect([response.status, response.body.code]).toEqual([409, 'CAPACITY_EXCEEDED']);
      expect(db.auditLog.create).not.toHaveBeenCalled();
      expect(db.notification.createMany).not.toHaveBeenCalled();
      expect(publish).not.toHaveBeenCalled();
    });

    it('books under the lock, does not count the order itself and tells the business, not its clients', async () => {
      db.order.count.mockResolvedValue(4);
      expect((await book()).status).toBe(200);
      expect(db.$queryRaw.mock.calls[0][1]).toBe(JSON.stringify(['direct-booking', 'provider-a']));
      expect(db.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(db.order.updateMany.mock.invocationCallOrder[0]);
      for (const query of [db.order.count, db.order.findFirst]) {
        expect(query.mock.calls[0][0].where).toMatchObject({ id: { not: 'order-1' }, matchedProviderId: 'provider-a' });
      }
      const told = db.notification.createMany.mock.calls[0][0].data as Array<{ userId: string; type: string }>;
      expect(told.map(({ userId }) => userId).sort()).toEqual(['owner-a', 'provider-a', 'staff-a']);
      expect(told[0].type).toBe('booking_confirmed');
    });

    it('needs no room without a fixed time', async () => {
      schedule = { scheduleFlexibility: 'asap', scheduledAt: null };
      db.order.count.mockResolvedValue(5);
      expect((await book()).status).toBe(200);
      expect(db.$queryRaw.mock.calls.filter(([sql]) => sql.join('').includes('advisory'))).toEqual([]);
    });

    it('stays booked when the notification fails', async () => {
      db.notification.createMany.mockRejectedValue(new Error('no notifications'));
      expect((await book()).status).toBe(200);
    });
  });
});

describe('booking again', () => {
  const reorder = (body: object = {}) => request(app)
    .post('/api/orders/order-1/reorder').set('Authorization', asCustomer).send(body);
  const prefill = () => request(app).get('/api/orders/order-1/rebooking').set('Authorization', asCustomer);
  const original = {
    ...baseOrder, ...matchedParty, status: OrderStatus.completed as OrderStatus, budget: 100,
    scheduledAt: new Date('2026-12-02T12:00:00Z'), scheduleFlexibility: 'specific', answers: { size: 'Small', removed: 'x' },
  };

  beforeEach(() => {
    db.order.findUnique.mockResolvedValue(original);
    db.order.create.mockImplementation(async ({ data }: { data: object }) => ({ ...baseOrder, ...data, id: 'order-2' }));
    db.company.findUniqueOrThrow.mockResolvedValue({ name: 'Sample Business' });
    db.serviceCatalog.findUniqueOrThrow.mockResolvedValue({ name: 'Cleaning' });
    const bookable = db.providerServicePackage.findFirst.getMockImplementation()!;
    db.providerServicePackage.findFirst.mockImplementation(async (query: { orderBy?: object }) =>
      (query.orderBy ? { finalPrice: 80, currency: 'CAD' } : bookable(query)));
    db.providerServicePackage.findUniqueOrThrow.mockImplementation(async () => (
      { ...row, name: 'Fast', finalPrice: 95, currency: 'CAD', serviceCatalog: { lockedBookingMode: null } }));
  });

  it('starts from the old request, without its price, time, business or old questions', async () => {
    expect((await reorder()).status).toBe(201);
    const { data } = db.order.create.mock.calls[0][0];
    expect(data).toMatchObject({
      status: OrderStatus.draft, originalOrderId: 'order-1', entryPoint: 'reorder',
      description: baseOrder.description, address: baseOrder.address, answers: { size: 'Small' }, scheduledAt: null,
    });
    for (const field of [...Object.keys(matchedParty), 'budget', 'phase']) expect(data).not.toHaveProperty(field);
  });

  it.each(lostEligibility)('is still possible, and says that the business is not, when %s', async (_label, change) => {
    change(row);
    expect((await prefill()).body.business).toEqual({ name: 'Sample Business', askedFirst: false, package: null });
    expect((await reorder()).status).toBe(201);
  });

  it.each([['quote_first', false], ['direct_booking', true]])('shows the price of today; %s is asked first: %s', async (mode, askedFirst) => {
    row.bookingMode = mode;
    expect((await prefill()).body).toMatchObject({
      serviceName: 'Cleaning', description: baseOrder.description, answers: { size: 'Small' },
      business: { askedFirst, package: { name: 'Fast', price: 95, currency: 'CAD' } }, lowestPrice: { price: 80, currency: 'CAD' },
    });
    expect(db.order.create).not.toHaveBeenCalled();
  });

  it.each([OrderStatus.matching, OrderStatus.contracted, OrderStatus.in_progress])('is refused while the order is %s', async (status) => {
    db.order.findUnique.mockResolvedValue({ ...original, status });
    for (const response of [await reorder(), await prefill()]) {
      expect([response.status, response.body.code]).toEqual([409, 'ORDER_NOT_FINISHED']);
    }
    expect(db.order.create).not.toHaveBeenCalled();
  });

  it('is only for the customer of the order', async () => {
    db.order.findUnique.mockResolvedValue({ ...original, customerId: 'customer-b' });
    expect((await reorder()).status).toBe(403);
    expect((await prefill()).status).toBe(403);
  });

  it('sends an older draft without the business that it names', async () => {
    db.order.findFirst.mockResolvedValue({ ...baseOrder, ...matchedParty, id: 'order-2', status: OrderStatus.draft });
    db.order.update.mockRejectedValue(new Error('stop after the update'));
    await request(app).post('/api/orders/draft/order-2/submit').set('Authorization', asCustomer).send({});

    expect(db.order.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        status: OrderStatus.submitted, matchedPackageId: null, matchedProviderId: null, matchedWorkspaceId: null,
      }),
    }));
  });
});

describe('quotes', () => {
  const quote = {
    id: 'quote-1', orderId: 'order-1', workspaceId: 'workspace-1', createdById: 'provider-a',
    versionNumber: 1, title: 'Quote #1', description: null, lineItems: [], subtotal: 1000, tax: 0,
    total: 1000, currency: 'CAD', notes: null, validUntil: null, counterOfferToQuote: null,
    order: { ...baseOrder, ...matchedParty, status: OrderStatus.matching },
  };
  const paths: Array<[string, QuoteStatus, () => request.Test, number]> = [
    ['create', QuoteStatus.DRAFT, () => request(app).post('/api/quotes/order/order-1')
      .set('Authorization', asProvider).send({ subtotal: 1000, tax: 0, total: 1000 }), 201],
    ['send', QuoteStatus.DRAFT, () => request(app).post('/api/quotes/quote-1/send')
      .set('Authorization', asProvider).send({}), 200],
    ['accept', QuoteStatus.SENT, () => request(app).post('/api/quotes/quote-1/accept')
      .set('Authorization', asCustomer).send({}), 200],
    ['counter', QuoteStatus.SENT, () => request(app).post('/api/quotes/quote-1/counter')
      .set('Authorization', asProvider).send({ amount: 900 }), 201],
    ['respond with accept', QuoteStatus.SENT, () => request(app).post('/api/quotes/quote-1/respond')
      .set('Authorization', asCustomer).send({ action: 'accept' }), 200],
  ];

  function expectNoWrites() {
    for (const write of [
      db.quote.create, db.quote.update, db.quote.updateMany, db.order.update, db.order.updateMany,
      db.orderContract.create, db.contractVersion.create, db.contractEvent.create,
    ]) expect(write).not.toHaveBeenCalled();
  }

  describe.each(paths)('%s', (_name, status, send, okStatus) => {
    beforeEach(() => {
      db.order.findUnique.mockResolvedValue(quote.order);
      db.quote.findUnique.mockResolvedValue({ ...quote, status });
      db.quote.findFirst.mockResolvedValue({ versionNumber: 1 });
      db.quote.create.mockResolvedValue({ ...quote, id: 'quote-2' });
      db.quote.update.mockResolvedValue(quote);
      db.order.updateMany.mockResolvedValue({ count: 1 });
      db.orderContract.create.mockResolvedValue({ id: 'contract-1' });
      db.contractVersion.create.mockResolvedValue({ id: 'version-1' });
    });

    it.each(lostEligibility)('is refused and nothing changes when %s', async (_label, change) => {
      change(row);

      expectRefused(await send());
      expectNoWrites();
    });

    it('works for an eligible business', async () => {
      expect((await send()).status).toBe(okStatus);
    });
  });

  it.each([
    ['accept', {}],
    ['respond', { action: 'accept' }],
  ])('%s does not reopen an order that is no longer waiting', async (action, body) => {
    db.quote.findUnique.mockResolvedValue({ ...quote, status: QuoteStatus.SENT });
    db.order.updateMany.mockResolvedValue({ count: 0 });

    const response = await request(app)
      .post(`/api/quotes/quote-1/${action}`).set('Authorization', asCustomer).send(body);

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('INVALID_STATE');
    expect(db.quote.update).not.toHaveBeenCalled();
    expect(db.contractVersion.create).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });

  it('does not accept a quote from another business than the one matched to the order', async () => {
    db.quote.findUnique.mockResolvedValue({ ...quote, workspaceId: 'workspace-2', status: QuoteStatus.SENT });

    expectRefused(await request(app).post('/api/quotes/quote-1/accept').set('Authorization', asCustomer).send({}));
    expectNoWrites();
  });
});
