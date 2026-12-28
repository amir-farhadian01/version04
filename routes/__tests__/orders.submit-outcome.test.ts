import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import { Prisma } from '@prisma/client';
import { publish } from '../../lib/bus.js';
import request from 'supertest';
const mocks = vi.hoisted(() => ({
  db: {
    order: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    serviceCatalog: { findUnique: vi.fn() }, providerServicePackage: { count: vi.fn() },
    auditLog: { create: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
    bookingTimeProposal: { findMany: vi.fn().mockResolvedValue([]) }, $transaction: vi.fn(),
  },
  viewer: { userId: 'customer', role: 'customer' },
  eligible: vi.fn(), auto: vi.fn(), invite: vi.fn(), capacity: vi.fn(),
}));
vi.mock('../../lib/db.js', () => ({ default: mocks.db }));
vi.mock('../../lib/bus.js', () => ({ publish: vi.fn() }));
vi.mock('../../lib/auth.middleware.js', () => ({ authenticate: (req: { user?: object }, _res: unknown, next: () => void) => { req.user = mocks.viewer; next(); } }));
vi.mock('../../lib/matching/eligibility.js', () => ({ findEligiblePackagesForOffer: mocks.eligible, findEligibleNegotiationPackagesForOffer: vi.fn() }));
vi.mock('../../lib/matching/orchestrator.js', () => ({ autoMatchOffer: mocks.auto }));
const tell = vi.hoisted(() => vi.fn());
vi.mock('../../lib/requestNotices.js', () => ({ tellBusinessesOfRequest: tell, expireStaleAttempts: vi.fn() }));
vi.mock('../../lib/matching/roundRobin.js', () => ({
  roundRobinInviteOffer: mocks.invite, expireStaleAttempts: vi.fn(),
  RoundRobinValidationError: class RoundRobinValidationError extends Error {},
}));
vi.mock('../../lib/orderCapacity.js', () => ({ checkPackageCapacity: mocks.capacity, reserveProviderSlot: vi.fn(), releaseProviderSlot: vi.fn() }));
vi.mock('../../lib/orderSnapshot.js', () => ({ snapshotSchemaForOrder: vi.fn().mockResolvedValue({}), withOrderTraceIds: (s: object) => s }));
vi.mock('../../lib/orderPayments.js', () => ({ getOrderPaymentSummary: vi.fn().mockResolvedValue(null), releaseEscrowPayment: vi.fn(), refundEscrowPayment: vi.fn() }));
vi.mock('../../lib/orderPhotosForValidate.js', () => ({ photosJsonToUploadRows: vi.fn().mockReturnValue({ ok: true, rows: [] }) }));
vi.mock('../../lib/serviceQuestionnaireValidate.js', () => ({ validateServiceAnswers: vi.fn().mockReturnValue({ valid: true }) }));
import orders from '../orders.js';
import { findOrderPlace } from '../../lib/orderPlace.js';
import { RoundRobinValidationError } from '../../lib/matching/roundRobin.js';
const app = express(); app.use(express.json()); app.use('/api/orders', orders);
const expires = new Date('2030-01-01T00:00:00Z');
const draft = {
  id: 'order', customerId: 'customer', serviceCatalogId: 'catalog', status: 'draft', phase: 'offer',
  answers: {}, photos: [], description: 'A synthetic local service request.', descriptionAiAssisted: false,
  address: 'Synthetic address', scheduleFlexibility: 'asap', scheduledAt: null,
  locationLat: null, locationLng: null, createdAt: new Date('2026-01-01'), updatedAt: new Date('2026-01-01'),
};
const submitTime = new Date('2026-12-06T20:00:00Z');
let saved: typeof draft & {
  autoMatchExhausted?: boolean;
  matchingExpiresAt?: Date | null;
  lastSubmitMatchOutcome?: string | null;
  submittedAt: Date;
  matchedProviderId?: string | null;
};
async function expectOwnerReads(outcome: string | null) {
  const detail = await request(app).get('/api/orders/order');
  expect(detail.status).toBe(200);
  expect(detail.body.lastSubmitMatchOutcome).toBe(outcome);
  const status = await request(app).get('/api/orders/order/status');
  expect(status.status).toBe(200);
  expect(status.body.data.lastSubmitMatchOutcome).toBe(outcome);
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.viewer.userId = 'customer';
  mocks.viewer.role = 'customer';
  saved = { ...draft, status: 'submitted', autoMatchExhausted: false,
    submittedAt: submitTime, matchingExpiresAt: expires };
  mocks.db.serviceCatalog.findUnique.mockResolvedValue(null);
  mocks.db.providerServicePackage.count.mockResolvedValue(0);
  mocks.db.order.updateMany.mockImplementation(async ({ data }: { data: { lastSubmitMatchOutcome: string } }) => {
    saved = { ...saved, lastSubmitMatchOutcome: data.lastSubmitMatchOutcome };
    return { count: 1 };
  });
  mocks.db.order.findFirst.mockResolvedValue(draft);
  mocks.db.order.update.mockImplementation(async () => saved);
  mocks.db.order.findUnique.mockImplementation(async () => saved);
  mocks.db.$transaction.mockImplementation(async (fn: (db: typeof mocks.db) => unknown) => fn(mocks.db));
  mocks.eligible.mockResolvedValue([]);
  mocks.invite.mockResolvedValue({ invitedCount: 0, attemptIds: [] });
});
// The legacy /:id/submit wrapper has additional terms/package requirements.
const url = '/api/orders/draft/order/submit';
describe('where the request is', () => {
  const savedPlace = () => {
    const { locationLat, locationLng } = mocks.db.order.update.mock.calls[0]![0].data;
    return [locationLat, locationLng];
  };
  it('is looked up from the address when the app sends no position', async () => {
    vi.mocked(findOrderPlace).mockResolvedValueOnce({ lat: 43.65, lng: -79.46 });
    expect((await request(app).post(url).send({ address: '100 High Park Ave' })).status).toBe(200);
    expect(findOrderPlace).toHaveBeenCalledWith('100 High Park Ave');
    expect(savedPlace()).toEqual([43.65, -79.46]);
  });
  it('keeps the position the app sends', async () => {
    expect((await request(app).post(url).send({ locationLat: 43.7, locationLng: -79.4 })).status).toBe(200);
    expect(findOrderPlace).not.toHaveBeenCalled();
    expect(savedPlace()).toEqual([43.7, -79.4]);
  });
  it('asks for a better address when nobody knows it, and sends nothing', async () => {
    vi.mocked(findOrderPlace).mockResolvedValueOnce('not_found');
    const response = await request(app).post(url).send({});
    expect([response.status, response.body.code]).toEqual([400, 'ADDRESS_NOT_FOUND']);
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
  it('refuses a text that is too long for an address', async () => {
    expect((await request(app).post(url).send({ address: 'a'.repeat(301) })).status).toBe(400);
    expect(findOrderPlace).not.toHaveBeenCalled();
  });
  it('still sends the request when the search is down', async () => {
    expect((await request(app).post(url).send({})).status).toBe(200);
    expect(savedPlace()).toEqual([null, null]);
  });
});
describe('canonical draft submit receipt contract', () => {
  it('reports waiting with invitation identifiers and expiry, not generic matching success', async () => {
    mocks.invite.mockImplementation(async () => {
      saved = { ...saved, status: 'matching' };
      return { invitedCount: 1, attemptIds: ['attempt'] };
    });
    const response = await request(app).post(url).send({});
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: 'order', status: 'matching', matchOutcome: {
      mode: 'round_robin_invited', invitedCount: 1, attemptIds: ['attempt'], windowExpiresAt: expires.toISOString(),
    } });
    expect(tell).toHaveBeenCalledWith('order');
    expect(mocks.db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.eligible).toHaveBeenCalledWith('order', [], { propagateErrors: true });
    expect(mocks.invite).toHaveBeenCalledWith('order', { propagateErrors: true, excludePackageIds: [] });
    expect(mocks.db.order.updateMany).not.toHaveBeenCalled();
  });
  it('reports an empty eligible result separately from matching failure', async () => {
    mocks.invite.mockImplementation(async () => {
      saved = { ...saved, autoMatchExhausted: true, matchingExpiresAt: null };
      return { invitedCount: 0, attemptIds: [] };
    });
    const response = await request(app).post(url).send({});
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: 'order', status: 'submitted', autoMatchExhausted: true,
      matchOutcome: { mode: 'no_eligible_providers', reason: 'no_negotiation_eligible_packages', windowExpiresAt: null } });
    expect(mocks.db.order.updateMany).toHaveBeenCalledWith({
      where: { id: 'order', customerId: 'customer', submittedAt: submitTime, status: 'submitted', matchedProviderId: null },
      data: { lastSubmitMatchOutcome: 'no_eligible_providers' },
    });
    await expectOwnerReads('no_eligible_providers');
  });
  it('preserves the saved order identity and explicit reason when matching fails', async () => {
    mocks.invite.mockRejectedValueOnce(new Error('Synthetic matching failure'));
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const response = await request(app).post(url).send({});
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ id: 'order', status: 'submitted',
        matchOutcome: { mode: 'no_eligible_providers', reason: 'match_error' } });
      expect(mocks.db.order.update).toHaveBeenCalledOnce();
      await expectOwnerReads('match_error');
    } finally { errorLog.mockRestore(); }
  });
  it('does not start fallback matching when the initial eligibility query fails', async () => {
    mocks.eligible.mockRejectedValueOnce(new Error('Synthetic eligibility query failure'));
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const response = await request(app).post(url).send({});
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ id: 'order', autoMatchExhausted: false,
        matchOutcome: { reason: 'match_error' } });
      expect(mocks.invite).not.toHaveBeenCalled();
    } finally { errorLog.mockRestore(); }
  });
  it('returns the existing validation failure and saved recovery order', async () => {
    mocks.invite.mockRejectedValueOnce(new RoundRobinValidationError('Synthetic eligibility validation'));
    const response = await request(app).post(url).send({});
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ error: 'Synthetic eligibility validation', order: { id: 'order', status: 'submitted' } });
  });
  it('keeps capacity exhaustion distinct from an empty local result', async () => {
    mocks.eligible.mockResolvedValueOnce([{ package: { id: 'package' } }]);
    mocks.capacity.mockResolvedValueOnce({ allOverCapacity: true });
    const response = await request(app).post(url).send({});
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ code: 'CAPACITY_EXCEEDED', orderSaved: true,
      order: { id: 'order', status: 'submitted', lastSubmitMatchOutcome: 'capacity_exceeded' } });
    await expectOwnerReads('capacity_exceeded');
    mocks.db.order.findFirst.mockResolvedValue(saved);
    for (const [route, body] of [
      [url, {}],
      ['/api/orders/order/submit', { agreedToTerms: true, scope: 'A valid replay of the wizard scope' }],
    ] as const) {
      const retry = await request(app).post(route).send(body);
      expect(retry.status).toBe(409);
      expect(retry.body).toMatchObject({ code: 'CAPACITY_EXCEEDED', orderSaved: true,
        order: { id: 'order', lastSubmitMatchOutcome: 'capacity_exceeded' } });
    }
    expect(mocks.invite).not.toHaveBeenCalled();
    expect(mocks.capacity).toHaveBeenCalledOnce();
    expect(mocks.db.order.update).toHaveBeenCalledOnce();
    expect(mocks.db.order.updateMany).toHaveBeenCalledOnce();
    expect(mocks.db.auditLog.create).toHaveBeenCalledOnce();
    expect(publish).toHaveBeenCalledOnce();
  });
  it('excludes known full direct-booking packages when the matcher queries again', async () => {
    mocks.eligible.mockResolvedValueOnce([{ package: { id: 'full' } }, { package: { id: 'available' } }]);
    mocks.capacity.mockResolvedValueOnce({
      allOverCapacity: false,
      underCapacity: [{ packageId: 'available' }],
    });
    mocks.auto.mockResolvedValueOnce({ matched: true, attemptId: 'attempt' });
    const response = await request(app).post(url).send({});
    expect(response.status).toBe(200);
    expect(response.body.matchOutcome).toMatchObject({ mode: 'auto_matched' });
    expect(mocks.auto).toHaveBeenCalledWith('order', {
      depth: 0, propagateErrors: true, excludePackageIds: ['full'],
    });
    expect(mocks.invite).not.toHaveBeenCalled();
  });
  it('also reports a saved capacity result when the capacity filter removes every package', async () => {
    mocks.eligible.mockResolvedValueOnce([{ package: { id: 'package' } }]);
    mocks.capacity.mockResolvedValueOnce({ allOverCapacity: false, underCapacity: [] });
    const response = await request(app).post(url).send({});
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ code: 'CAPACITY_EXCEEDED', orderSaved: true, order: { id: 'order' } });
    await expectOwnerReads('capacity_exceeded');
    expect(mocks.invite).not.toHaveBeenCalled();
  });
  it('permits only one concurrent canonical or wizard submission to write, notify and match', async () => {
    let attempts = 0;
    let recorded = false;
    let release!: () => void;
    const bothReady = new Promise<void>(resolve => { release = resolve; });
    mocks.db.order.findFirst.mockImplementation(async () => recorded ? saved : draft);
    mocks.db.order.update.mockImplementation(async ({ where, data }: {
      where: { id: string; customerId: string; status: string };
      data: { description: string; customerPicks?: unknown };
    }) => {
      expect(where).toEqual({ id: 'order', customerId: 'customer', status: 'draft' });
      attempts++;
      if (attempts === 2) release();
      await bothReady;
      if (recorded) {
        throw new Prisma.PrismaClientKnownRequestError('No matching draft', { code: 'P2025', clientVersion: '5.22.0' });
      }
      recorded = true;
      saved = { ...saved, description: data.description };
      return saved;
    });
    const description = 'This payload was submitted by the canonical screen.';
    const scope = 'This is the submitted payload from the wizard.';
    const results = await Promise.all([
      request(app).post(url).send({ description }),
      request(app).post('/api/orders/order/submit').send({ agreedToTerms: true, scope }),
    ]);
    expect(results.map(r => r.status).sort()).toEqual([200, 409]);
    const winner = results[0].status === 200 ? description : scope;
    expect(saved.description).toBe(winner);
    expect(results.find(r => r.status === 409)?.body).toMatchObject({ code: 'ALREADY_SUBMITTED',
      orderSaved: true, order: { id: 'order', description: winner } });
    expect(attempts).toBe(2);
    expect(mocks.db.auditLog.create).toHaveBeenCalledOnce();
    expect(publish).toHaveBeenCalledOnce();
    expect(mocks.eligible).toHaveBeenCalledOnce();
    expect(mocks.invite).toHaveBeenCalledOnce();
  }, 4_000);
  it('does not infer an outcome for older orders or show a stale outcome after matching', async () => {
    await expectOwnerReads(null);
    saved = { ...saved, status: 'contracted', lastSubmitMatchOutcome: 'match_error' };
    await expectOwnerReads(null);
  });
  it('does not expose the outcome to staff or grant a different customer access', async () => {
    saved = { ...saved, lastSubmitMatchOutcome: 'match_error' };
    mocks.viewer.userId = 'staff';
    mocks.viewer.role = 'support';
    const staff = await request(app).get('/api/orders/order');
    expect(staff.status).toBe(200);
    expect(staff.body).not.toHaveProperty('lastSubmitMatchOutcome');
    mocks.viewer.role = 'customer';
    expect((await request(app).get('/api/orders/order')).status).toBe(403);
    expect((await request(app).get('/api/orders/order/status')).status).toBe(403);
  });
  it('preserves the submit receipt when a competing transition prevents recording an outcome', async () => {
    mocks.db.order.updateMany.mockImplementationOnce(async () => {
      saved = { ...saved, status: 'cancelled' };
      return { count: 0 };
    });
    const response = await request(app).post(url).send({});
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('cancelled');
    await expectOwnerReads(null);
  });
});
