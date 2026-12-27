import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { BaseOrderStatus, ContractVersionStatus, OrderKind, OrderStatus, PaymentStatus } from '@prisma/client';

// Start, finish and CRM stages of a confirmed booking: real routers and authentication, mocked persistence.
const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  company: { findUnique: vi.fn() },
  companyUser: { findUnique: vi.fn() },
  serviceCatalog: { findUnique: vi.fn() },
  order: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  orderContract: { update: vi.fn() },
  contractVersion: { findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  contractEvent: { create: vi.fn() },
  jobRecord: { findUnique: vi.fn(), upsert: vi.fn() },
  product: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  payment: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  transaction: { findMany: vi.fn(), create: vi.fn() },
  providerServicePackage: { findFirst: vi.fn() },
  offerMatchAttempt: { findFirst: vi.fn(), findMany: vi.fn(), updateMany: vi.fn() },
  notification: { create: vi.fn() },
  workspacePipelineStage: { findUnique: vi.fn() },
  auditLog: { create: vi.fn() },
  $transaction: vi.fn(),
}));
vi.hoisted(() => {
  process.env.JWT_SECRET = 'confirmed-booking-test-access-secret';
  process.env.JWT_REFRESH_SECRET = 'confirmed-booking-test-refresh-secret';
});
vi.mock('../../lib/db.js', () => ({ default: db, prisma: db }));
vi.mock('../../lib/bus.js', () => ({ publish: vi.fn() }));
vi.mock('../../lib/tokenBlacklist.js', () => ({ isTokenBlacklisted: async () => false }));

import ordersRoutes from '../orders.js';
import workspacesRoutes from '../workspaces.js';
import orderContractsRoutes from '../orderContracts.js';
import { customBundleOrdersRoutes } from '../customOrdersAndForms.js';
import { signAccessToken } from '../../lib/jwt.js';
import { publish } from '../../lib/bus.js';

const app = express();
app.use(express.json());
app.use('/api/orders/:orderId/contracts', orderContractsRoutes);
app.use('/api/orders', customBundleOrdersRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/workspaces', workspacesRoutes);

type Version = { id: string; versionNumber: number; status: ContractVersionStatus; sentAt: Date | null; sentById?: string };
type State = {
  status: OrderStatus;
  orderKind: OrderKind;
  stock: number;
  job: { actualStartAt?: Date; status?: string; completedAt?: Date } | null;
  versions: Version[];
  approvedVersionId: string | null;
  payment: { status: PaymentStatus; amount: number } | null;
};
let state: State;
const members: Record<string, string> = { 'staff-1': 'staff', 'client-1': 'client' };
const contract = (...statuses: ContractVersionStatus[]) => {
  state.versions = statuses.map((status, index) => ({
    id: `version-${index + 1}`, versionNumber: index + 1, status, sentAt: status === ContractVersionStatus.draft ? null : new Date(), sentById: 'owner-1',
  }));
  state.approvedVersionId = state.versions.find((version) => version.status === ContractVersionStatus.approved)?.id ?? null;
};
const orderRow = () => ({
  id: 'order-1', customerId: 'customer-1', serviceCatalogId: 'catalog-1', schemaSnapshot: null, answers: {}, photos: [],
  description: 'Synthetic', scheduleFlexibility: 'asap', address: 'Synthetic', entryPoint: 'direct', phase: 'job',
  status: state.status, orderKind: state.orderKind, cancelledAt: null, currentStageId: null, createdAt: new Date(), updatedAt: new Date(),
  matchedPackageId: 'package-1', matchedProviderId: 'provider-1', matchedWorkspaceId: 'workspace-1',
  matchedPackage: {
    id: 'package-1', name: 'Package', finalPrice: 79, currency: 'CAD',
    bom: [{ productId: 'product-1', quantity: 2, product: { id: 'product-1', name: 'Oil', stockQuantity: state.stock } }],
  },
  matchedProvider: { id: 'provider-1', displayName: 'Provider' },
  matchedWorkspace: { id: 'workspace-1', name: 'Workspace' },
  orderContract: state.versions.length
    ? {
        id: 'contract-1',
        currentVersionId: state.approvedVersionId,
        currentVersion: state.versions.find((version) => version.id === state.approvedVersionId) ?? null,
        versions: [...state.versions].reverse()
          .filter(({ status }) => status === ContractVersionStatus.sent || status === ContractVersionStatus.rejected),
      }
    : null,
});
const matches = (filter: unknown, value: unknown) =>
  filter === undefined || filter === value || (filter as { in?: unknown[] })?.in?.includes(value) === true;

beforeEach(() => {
  vi.resetAllMocks();
  state = {
    status: OrderStatus.contracted, orderKind: OrderKind.service_request, stock: 5, job: { status: 'scheduled' },
    versions: [], approvedVersionId: null, payment: null,
  };
  db.$transaction.mockImplementation(async (callback: (tx: typeof db) => unknown) => {
    const before = structuredClone(state);
    try {
      return await callback(db);
    } catch (error) {
      state = before;
      throw error;
    }
  });
  db.user.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => ({ id: where.id, role: 'customer', status: 'active' }));
  db.company.findUnique.mockResolvedValue({ id: 'workspace-1', ownerId: 'owner-1' });
  db.companyUser.findUnique.mockImplementation(async ({ where }: { where: { companyId_userId: { userId: string } } }) => {
    const role = members[where.companyId_userId.userId];
    return role ? { role } : null;
  });
  db.serviceCatalog.findUnique.mockResolvedValue(null);
  db.order.findUnique.mockImplementation(async () => orderRow());
  db.order.findUniqueOrThrow.mockImplementation(async () => orderRow());
  const save = (data: { status?: OrderStatus }) => { if (data.status) state.status = data.status; };
  db.order.update.mockImplementation(async ({ data }: { data: object }) => { save(data); return orderRow(); });
  db.order.updateMany.mockImplementation(async ({ where, data }: { where: { status?: unknown }; data: object }) => {
    if (!matches(where.status, state.status)) return { count: 0 };
    save(data);
    return { count: 1 };
  });
  db.contractVersion.findMany.mockImplementation(async () => state.versions);
  db.contractVersion.update.mockImplementation(async ({ where, data }: { where: { id: string }; data: object }) =>
    Object.assign(state.versions.find((version) => version.id === where.id)!, data));
  db.jobRecord.findUnique.mockImplementation(async () => state.job);
  db.jobRecord.upsert.mockImplementation(async ({ update }: { update: object }) => { state.job = { ...state.job, ...update }; });
  db.product.findUnique.mockImplementation(async () => ({ id: 'product-1', name: 'Oil', stockQuantity: state.stock }));
  db.product.update.mockImplementation(async () => { state.stock -= 2; });
  db.product.updateMany.mockImplementation(async ({ where }: { where: { stockQuantity: { gte: number } } }) => {
    if (state.stock < where.stockQuantity.gte) return { count: 0 };
    state.stock -= where.stockQuantity.gte;
    return { count: 1 };
  });
  db.payment.findUnique.mockImplementation(async () => state.payment);
  db.transaction.findMany.mockResolvedValue([]);
  db.providerServicePackage.findFirst.mockResolvedValue({ maxDailyBookings: 5 });
});

const as = (userId: string) => `Bearer ${signAccessToken({ userId, role: 'customer', email: `${userId}@example.test` })}`;
const post = (path: string, userId = 'owner-1', body: object = {}) =>
  request(app).post(`/api/orders/order-1/${path}`).set('Authorization', as(userId)).send(body);
const view = (userId: string) => request(app).get('/api/orders/order-1').set('Authorization', as(userId));

describe('starting the work', () => {
  it('needs no payment and no contract, and uses the stock once', async () => {
    const response = await post('start-job');
    expect(response.status).toBe(200);
    expect(response.body.order.status).toBe(OrderStatus.in_progress);
    expect(state).toMatchObject({ stock: 3, job: { status: 'in_progress', actualStartAt: expect.any(Date) } });
    expect(publish).toHaveBeenCalledWith('order.status.changed', { orderId: 'order-1', from: 'contracted', to: 'in_progress' });
    expect(db.payment.create).not.toHaveBeenCalled();
    expect(db.transaction.create).not.toHaveBeenCalled();
  });

  it('still works for an order that was paid online', async () => {
    state.status = OrderStatus.paid;
    expect((await post('start-job')).status).toBe(200);
    expect(state.status).toBe(OrderStatus.in_progress);
  });

  const { draft, sent, approved, rejected, superseded } = ContractVersionStatus;
  it.each([[[draft]], [[approved]], [[approved, rejected]], [[superseded, approved, draft]]])(
    'is not blocked by the contract versions %j', async (versions) => {
      contract(...versions);
      expect((await post('start-job')).status).toBe(200);
    });

  it('is not blocked by a draft that was withdrawn before it was sent', async () => {
    contract(superseded);
    state.versions[0]!.sentAt = null;
    expect((await post('start-job')).status).toBe(200);
  });

  it.each([[[sent]], [[approved, sent]], [[rejected]], [[rejected, sent]], [[superseded]], [[superseded, draft]]])(
    'waits for the customer with the contract versions %j', async (versions) => {
      contract(...versions);
      const response = await post('start-job');
      expect(response.status).toBe(409);
      expect(response.body.code).toBe('CONTRACT_NOT_APPROVED');
      expect(response.body.error).toMatch(/customer/);
      expect(state).toMatchObject({ status: OrderStatus.contracted, stock: 5, job: { status: 'scheduled' } });
      expect(db.auditLog.create).not.toHaveBeenCalled();
      expect(publish).not.toHaveBeenCalled();
    });

  it.each([OrderStatus.draft, OrderStatus.submitted, OrderStatus.matching, OrderStatus.matched, OrderStatus.cancelled, OrderStatus.completed])(
    'is refused for a %s order', async (status) => {
      state.status = status;
      expect((await post('start-job')).status).toBe(400);
      expect(state).toMatchObject({ status, stock: 5 });
    });

  it('changes nothing when a material is missing', async () => {
    state.stock = 1;
    const response = await post('start-job');
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ code: 'INSUFFICIENT_STOCK', bomErrors: [{ productId: 'product-1' }] });
    expect(response.body.error).toContain('Oil');
    expect(state).toMatchObject({ status: OrderStatus.contracted, stock: 1 });
  });

  it('lets only one of two requests through', async () => {
    db.order.findUnique.mockResolvedValue(orderRow()); // both requests read the order before one of them saves
    const responses = [await post('start-job'), await post('start-job')];
    expect(responses.map(({ status }) => status)).toEqual([200, 409]);
    expect(state.stock).toBe(3);
  });
});

describe('finishing the work', () => {
  beforeEach(() => { state.status = OrderStatus.in_progress; });

  it('needs no payment, and the customer sees it as finished', async () => {
    expect((await post('complete')).status).toBe(200);
    expect(state.job).toMatchObject({ status: 'completed', completedAt: expect.any(Date) });
    expect(publish).toHaveBeenCalledWith('orders.completed', { orderId: 'order-1' });
    expect(db.payment.create).not.toHaveBeenCalled();
    expect(db.payment.update).not.toHaveBeenCalled();
    const seen = await view('customer-1');
    expect(seen.body).toMatchObject({ status: OrderStatus.completed, payment: { status: 'none' } });
  });

  it('tells nobody that money was released when none was captured', async () => {
    state.payment = { status: PaymentStatus.pending, amount: 7900 };
    expect((await post('complete')).status).toBe(200);
    expect(db.notification.create).not.toHaveBeenCalled();
    expect(db.payment.update).not.toHaveBeenCalled();
  });

  it('still releases a payment that was captured online', async () => {
    state.payment = { status: PaymentStatus.captured, amount: 7900 };
    expect((await post('complete')).status).toBe(200);
    expect(db.payment.update).toHaveBeenCalledWith({ where: { orderId: 'order-1' }, data: { escrowReleaseAt: expect.any(Date) } });
  });

  it('is refused before the start and only once', async () => {
    db.order.findUnique.mockResolvedValueOnce({ ...orderRow(), status: OrderStatus.contracted });
    expect((await post('complete')).status).toBe(400);
    db.order.findUnique.mockResolvedValue(orderRow());
    expect([(await post('complete')).status, (await post('complete')).status]).toEqual([200, 409]);
  });
});

describe('who may run the work', () => {
  it.each([['start-job', OrderStatus.contracted], ['complete', OrderStatus.in_progress]] as const)('%s', async (path, status) => {
    for (const [userId, expected] of [
      ['owner-1', 200], ['provider-1', 200], ['staff-1', 200], ['client-1', 403], ['customer-1', 403], ['stranger-1', 403],
    ] as const) {
      state.status = status;
      expect([userId, (await post(path, userId)).status]).toEqual([userId, expected]);
      if (expected === 403) expect(state.status).toBe(status);
    }
  });
});

describe('contract of a confirmed booking', () => {
  it.each([[ContractVersionStatus.sent], [ContractVersionStatus.approved, ContractVersionStatus.sent]])(
    'shows the customer the version that waits for an approval (%s)', async (...versions) => {
      contract(...versions);
      const seen = await view('customer-1');
      expect(seen.body.customerContract.currentVersion).toEqual({ id: `version-${versions.length}`, status: 'sent' });
      expect(seen.body).toMatchObject({
        status: OrderStatus.contracted,
        matchedSummary: { workspace: { name: 'Workspace' }, package: { name: 'Package', finalPrice: 79 } },
      });
    });

  it.each([OrderStatus.in_progress, OrderStatus.completed, OrderStatus.paid])('an approval does not move a %s order back', async (status) => {
    contract(ContractVersionStatus.sent);
    state.status = status;
    const response = await post('contracts/version-1/approve', 'customer-1');
    expect(response.status).toBe(200);
    expect(response.body.version.status).toBe('approved');
    expect(state.status).toBe(status);
  });

  it('an approval still confirms an order that was only matched', async () => {
    contract(ContractVersionStatus.sent);
    state.status = OrderStatus.matched;
    expect((await post('contracts/version-1/approve', 'customer-1')).body.order.status).toBe(OrderStatus.contracted);
  });

  it('an approval does not confirm a business that can no longer be booked', async () => {
    contract(ContractVersionStatus.sent);
    state.status = OrderStatus.matched;
    db.providerServicePackage.findFirst.mockResolvedValue(null);
    const response = await post('contracts/version-1/approve', 'customer-1');
    expect([response.status, response.body.code]).toEqual([409, 'PROVIDER_NOT_ELIGIBLE']);
    expect([state.status, state.versions[0].status]).toEqual([OrderStatus.matched, ContractVersionStatus.sent]);
  });

  it.each([OrderStatus.matched, OrderStatus.contracted])('a contract sent by an earlier business is not approved (%s)', async (status) => {
    contract(ContractVersionStatus.sent);
    state.versions[0].sentById = 'earlier-business';
    state.status = status;
    const response = await post('contracts/version-1/approve', 'customer-1');
    expect([response.status, response.body.code]).toEqual([409, 'CONTRACT_OF_ANOTHER_BUSINESS']);
    expect([state.status, state.versions[0].status]).toEqual([status, ContractVersionStatus.sent]);
  });

  it('an approval that loses against a cancellation changes nothing', async () => {
    contract(ContractVersionStatus.sent);
    state.status = OrderStatus.matched;
    db.order.updateMany.mockImplementationOnce(async () => { state.status = OrderStatus.cancelled; return { count: 0 }; });
    const response = await post('contracts/version-1/approve', 'customer-1');
    expect([response.status, response.body.code]).toEqual([409, 'ORDER_CHANGED']);
    expect(state.versions[0].status).toBe(ContractVersionStatus.sent);
  });
});

it('the business cannot confirm a match by acknowledging it', async () => {
  state.status = OrderStatus.matched;
  db.offerMatchAttempt.findFirst.mockResolvedValue({
    id: 'attempt-1', offerId: 'order-1', providerId: 'provider-1', packageId: 'package-1', workspaceId: 'workspace-1', status: 'matched',
  });
  db.offerMatchAttempt.updateMany.mockResolvedValue({ count: 1 });
  const response = await request(app).post('/api/workspaces/workspace-1/inbox/attempt-1/acknowledge').set('Authorization', as('owner-1')).send({});
  expect(response.status).toBe(409);
  expect(response.body.code).toBe('BOOKING_NOT_CONFIRMED');
  expect(state.status).toBe(OrderStatus.matched);
  expect(db.offerMatchAttempt.updateMany).not.toHaveBeenCalled();
});

describe('CRM stages', () => {
  const move = (baseStatus: BaseOrderStatus, userId = 'owner-1') => {
    db.workspacePipelineStage.findUnique.mockResolvedValue({ id: 'stage-1', workspaceId: 'workspace-1', baseStatus });
    return request(app).patch('/api/orders/order-1/pipeline-stage').set('Authorization', as(userId)).send({ stageId: 'stage-1' });
  };

  it.each([BaseOrderStatus.InProgress, BaseOrderStatus.Completed])('%s follows the rules of a start', async (stage) => {
    contract(ContractVersionStatus.sent);
    const refused = await move(stage);
    expect(refused.status).toBe(409);
    expect(refused.body).toMatchObject({ status: 'error', code: 'CONTRACT_NOT_APPROVED' });
    expect(state).toMatchObject({ status: OrderStatus.contracted, stock: 5 });

    contract();
    expect((await move(stage)).status).toBe(200);
    expect(state).toMatchObject({ stock: 3, job: { actualStartAt: expect.any(Date) } });
    expect(Boolean(state.job?.completedAt)).toBe(stage === BaseOrderStatus.Completed);
  });

  it.each([BaseOrderStatus.InProgress, BaseOrderStatus.Completed])('%s needs a confirmed booking', async (stage) => {
    state.status = OrderStatus.matched;
    const response = await move(stage);
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('BOOKING_NOT_CONFIRMED');
    expect(state).toMatchObject({ status: OrderStatus.matched, stock: 5, job: { status: 'scheduled' } });
  });

  it('uses the stock once, also when a custom order goes back and starts again', async () => {
    state.orderKind = OrderKind.custom_bundle;
    for (const stage of [BaseOrderStatus.InProgress, BaseOrderStatus.InReview, BaseOrderStatus.InProgress, BaseOrderStatus.Completed]) {
      expect((await move(stage)).status).toBe(200);
    }
    expect(state.stock).toBe(3);
  });

  it('are not for a client of the business', async () => {
    expect((await move(BaseOrderStatus.InProgress, 'client-1')).status).toBe(403);
    expect(state.status).toBe(OrderStatus.contracted);
  });
});

describe('POST /accept-invite with another amount', () => {
  it.each([5000, 0, null, '50'])('refuses counterOfferAmount %j and leaves the invitation open', async (counterOfferAmount) => {
    state.status = OrderStatus.matching;
    db.offerMatchAttempt.findMany.mockResolvedValue([]);
    db.offerMatchAttempt.findFirst.mockResolvedValue({ id: 'attempt-1', packageId: 'package-1' });
    db.offerMatchAttempt.updateMany.mockResolvedValue({ count: 1 });
    const response = await post('accept-invite', 'provider-1', { accepted: true, counterOfferAmount });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('COUNTER_OFFER_NOT_SUPPORTED');
    expect(db.offerMatchAttempt.updateMany).not.toHaveBeenCalled();
    expect((await post('accept-invite', 'provider-1', { accepted: true })).status).toBe(200);
  });
});
