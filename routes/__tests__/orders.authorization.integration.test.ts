import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { OrderStatus, MatchAttemptStatus } from '@prisma/client';

// This is intentionally a router + real authenticate middleware test. The
// persistence and message-bus edges are synthetic so it remains disposable.
const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  order: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn(), count: vi.fn() },
  providerServicePackage: { findFirst: vi.fn() },
  $queryRaw: vi.fn(),
  company: { findMany: vi.fn() },
  companyUser: { findMany: vi.fn() },
  offerMatchAttempt: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), updateMany: vi.fn() },
  service: { groupBy: vi.fn() },
  auditLog: { create: vi.fn() },
  $transaction: vi.fn(),
}));

vi.hoisted(() => {
  process.env.JWT_SECRET = 'cycle4-test-access-secret-only';
  process.env.JWT_REFRESH_SECRET = 'cycle4-test-refresh-secret-only';
});

vi.mock('../../lib/db.js', () => ({ default: db, prisma: db }));
vi.mock('../../lib/bus.js', () => ({ publish: vi.fn() }));
vi.mock('../../lib/tokenBlacklist.js', () => ({ isTokenBlacklisted: vi.fn().mockResolvedValue(false) }));
vi.mock('../../lib/matching/roundRobin.js', () => ({
  expireStaleAttempts: vi.fn().mockResolvedValue({ expiredCount: 0, replaced: 0 }),
  roundRobinInviteOffer: vi.fn(),
  RoundRobinValidationError: class RoundRobinValidationError extends Error {},
}));

import ordersRoutes from '../orders.js';
import { signAccessToken } from '../../lib/jwt.js';
import { publish } from '../../lib/bus.js';

const app = express();
app.use(express.json());
app.use('/api/orders', ordersRoutes);

const order = {
  id: 'order-1',
  customerId: 'customer-a',
  status: OrderStatus.matching,
  matchingExpiresAt: new Date(Date.now() + 60_000),
};

const tokenFor = (userId: string, role: string) =>
  signAccessToken({ userId, role, email: `${userId}@example.test` });

beforeEach(() => {
  vi.clearAllMocks();
  db.user.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => {
    const role = where.id.startsWith('provider') ? 'provider' : 'customer';
    return { role };
  });
  db.order.findUnique.mockResolvedValue(order);
  db.offerMatchAttempt.findMany.mockResolvedValue([]);
  db.company.findMany.mockResolvedValue([{ id: 'workspace-1' }]);
  db.companyUser.findMany.mockResolvedValue([]);
  db.offerMatchAttempt.updateMany.mockResolvedValue({ count: 1 });
  db.offerMatchAttempt.findUnique.mockResolvedValue(null);
  db.service.groupBy.mockResolvedValue([]);
  db.$transaction.mockImplementation(async (callback: (tx: typeof db) => unknown) => callback(db));
  db.offerMatchAttempt.findFirst.mockImplementation(async ({ where }: { where: { providerId: string } }) =>
    where.providerId === 'provider-a'
      ? {
          id: 'attempt-1',
          offerId: order.id,
          providerId: 'provider-a',
          packageId: 'package-1',
          status: MatchAttemptStatus.invited,
        }
      : null,
  );
});

describe('order authorization regressions (real router and authenticate middleware)', () => {
  it('returns 401 before data access when authentication is absent', async () => {
    const response = await request(app).get(`/api/orders/${order.id}/candidates`);

    expect(response.status).toBe(401);
    expect(db.order.findUnique).not.toHaveBeenCalled();
  });

  it('allows the owning customer to read candidates but denies Customer B', async () => {
    const owner = await request(app)
      .get(`/api/orders/${order.id}/candidates`)
      .set('Authorization', `Bearer ${tokenFor('customer-a', 'customer')}`);
    const unrelatedCustomer = await request(app)
      .get(`/api/orders/${order.id}/candidates`)
      .set('Authorization', `Bearer ${tokenFor('customer-b', 'customer')}`);

    expect(owner.status).toBe(200);
    expect(unrelatedCustomer.status).toBe(403);
  });

  it('denies Customer B selection without entering the mutation transaction', async () => {
    const response = await request(app)
      .post(`/api/orders/${order.id}/select-provider`)
      .set('Authorization', `Bearer ${tokenFor('customer-b', 'customer')}`)
      .send({ attemptId: 'attempt-1' });

    expect(response.status).toBe(403);
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });

  it('allows the invited provider and keeps an unrelated provider outside the invitation contract', async () => {
    const invited = await request(app)
      .post(`/api/orders/${order.id}/accept-invite`)
      .set('Authorization', `Bearer ${tokenFor('provider-a', 'provider')}`)
      .send({ accepted: true });
    const unrelated = await request(app)
      .post(`/api/orders/${order.id}/accept-invite`)
      .set('Authorization', `Bearer ${tokenFor('provider-b', 'provider')}`)
      .send({ accepted: true });

    expect(invited.status).toBe(200);
    expect(invited.body).toMatchObject({ success: true, attemptId: 'attempt-1' });
    expect(unrelated.status).toBe(404);
    expect(unrelated.body.error).toContain('No active invitation');
  });

  it('records no audit when the invitation response loses its conditional claim', async () => {
    db.offerMatchAttempt.updateMany.mockResolvedValueOnce({ count: 0 });
    const response = await request(app)
      .post('/api/orders/' + order.id + '/accept-invite')
      .set('Authorization', 'Bearer ' + tokenFor('provider-a', 'provider'))
      .send({ accepted: true });

    expect(response.status).toBe(409);
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });

  it.each([{}, { attemptId: '' }, { attemptId: 42 }])(
    'rejects an invalid selection body %j before order access',
    async (body) => {
      const response = await request(app)
        .post(`/api/orders/${order.id}/select-provider`)
        .set('Authorization', `Bearer ${tokenFor('customer-a', 'customer')}`)
        .send(body);

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('attemptId is required');
      expect(db.order.findUnique).not.toHaveBeenCalled();
      expect(db.$transaction).not.toHaveBeenCalled();
    },
  );

  it('rejects selection after the order has already been contracted', async () => {
    db.order.findUnique.mockResolvedValueOnce({ ...order, status: OrderStatus.contracted });
    const response = await request(app)
      .post(`/api/orders/${order.id}/select-provider`)
      .set('Authorization', `Bearer ${tokenFor('customer-a', 'customer')}`)
      .send({ attemptId: 'attempt-1' });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Order is not in matching status');
    expect(db.offerMatchAttempt.findUnique).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    ['daily maximum', 2, null],
    ['occupied minute', 1, { id: 'confirmed-booking' }],
  ])('keeps a fixed-time quote open at the %s', async (_label, dailyCount, slot) => {
    db.order.findUnique.mockResolvedValueOnce({
      ...order, scheduleFlexibility: 'specific', scheduledAt: new Date('2030-06-10T15:00:00Z'),
    });
    db.offerMatchAttempt.findUnique.mockResolvedValueOnce({
      id: 'attempt-1', offerId: order.id, providerId: 'provider-a', packageId: 'package-1',
      status: MatchAttemptStatus.accepted,
    });
    db.providerServicePackage.findFirst.mockResolvedValueOnce({ maxDailyBookings: 2 });
    db.order.count.mockResolvedValueOnce(dailyCount);
    if (slot) db.order.findFirst.mockResolvedValueOnce(slot);

    const response = await request(app)
      .post(`/api/orders/${order.id}/select-provider`)
      .set('Authorization', `Bearer ${tokenFor('customer-a', 'customer')}`)
      .send({ attemptId: 'attempt-1' });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('CAPACITY_EXCEEDED');
    expect(db.$queryRaw.mock.calls.filter(([sql]) => sql.join('').includes('advisory'))).toHaveLength(1);
    expect(db.order.updateMany).not.toHaveBeenCalled();
    expect(db.offerMatchAttempt.updateMany).not.toHaveBeenCalled();
    expect(db.auditLog.create).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });

  it.each([
    ['missing', null],
    ['another order', { offerId: 'order-other', status: MatchAttemptStatus.accepted }],
    ['invited only', { offerId: order.id, status: MatchAttemptStatus.invited }],
    ['declined', { offerId: order.id, status: MatchAttemptStatus.declined }],
  ])('rejects a %s candidate without mutating the order', async (_label, candidate) => {
    db.offerMatchAttempt.findUnique.mockResolvedValueOnce(candidate);
    const response = await request(app)
      .post(`/api/orders/${order.id}/select-provider`)
      .set('Authorization', `Bearer ${tokenFor('customer-a', 'customer')}`)
      .send({ attemptId: 'attempt-1' });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Chosen attempt must be an accepted candidate for this order');
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.offerMatchAttempt.updateMany).not.toHaveBeenCalled();
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });
});

describe('unpaid cancellation transition (mock persistence)', () => {
  it('returns a conflict without audit or publication when the expected state changes', async () => {
    db.$queryRaw.mockResolvedValueOnce([{ free: true }]);
    db.order.updateMany.mockResolvedValueOnce({ count: 0 });

    const response = await request(app)
      .post(`/api/orders/${order.id}/cancel`)
      .set('Authorization', `Bearer ${tokenFor('customer-a', 'customer')}`)
      .send({ reason: 'Synthetic cancellation' });

    expect(db.order.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: order.id, status: OrderStatus.matching }),
    }));
    expect(response.status).toBe(409);
    expect(db.auditLog.create).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });
});
