import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { BaseOrderStatus, OrderKind, OrderStatus } from '@prisma/client';

// Walk-in and custom bundle: real routers and authentication, mocked persistence.
const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), count: vi.fn() },
  company: { findUnique: vi.fn(), count: vi.fn() },
  companyUser: { findUnique: vi.fn() },
  serviceCatalog: { findUnique: vi.fn() },
  providerServicePackage: { findFirst: vi.fn(), findMany: vi.fn() },
  customIntakeForm: { findFirst: vi.fn() },
  workspacePipelineStage: { findFirst: vi.fn(), findUnique: vi.fn() },
  staffSlotBlock: { findFirst: vi.fn(async (): Promise<{ id: string } | null> => null) },
  order: { create: vi.fn(), findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn(), updateMany: vi.fn(), count: vi.fn() },
  orderContract: { create: vi.fn(), update: vi.fn() },
  contractVersion: { create: vi.fn(), findMany: vi.fn() },
  jobRecord: { findUnique: vi.fn(), upsert: vi.fn() },
  contractEvent: { create: vi.fn() },
  auditLog: { create: vi.fn() },
  bookingTimeProposal: { updateMany: vi.fn() },
  $queryRaw: vi.fn(),
  $transaction: vi.fn(),
}));
vi.hoisted(() => {
  process.env.JWT_SECRET = 'booking-doors-test-access-secret';
  process.env.JWT_REFRESH_SECRET = 'booking-doors-test-refresh-secret';
});
vi.mock('../../lib/db.js', () => ({ default: db, prisma: db }));
vi.mock('../../lib/bus.js', () => ({ publish: vi.fn() }));
vi.mock('../../lib/tokenBlacklist.js', () => ({ isTokenBlacklisted: async () => false }));
vi.mock('../../lib/businessHours.js', () => ({ isWorkspaceOpenForWalkIn: async () => ({ isOpen: true }) }));
vi.mock('../../lib/orderCapacity.js', async (original) => ({
  ...(await original<typeof import('../../lib/orderCapacity.js')>()),
  checkPackageCapacity: async () => ({ underCapacity: [], overCapacity: [], allOverCapacity: false }),
}));

import ordersRoutes from '../orders.js';
import { customBundleOrdersRoutes } from '../customOrdersAndForms.js';
import { signAccessToken } from '../../lib/jwt.js';
import { publish } from '../../lib/bus.js';
import {
  eligiblePackageRow,
  lostBusinessEligibility,
  matchesWhere,
  type PackageRow,
} from '../../tests/fixtures/eligibleBusinessFixture.js';

const app = express();
app.use(express.json());
app.use('/api/orders', customBundleOrdersRoutes);
app.use('/api/orders', ordersRoutes);

const auth = (userId: string, role: string) =>
  `Bearer ${signAccessToken({ userId, role, email: `${userId}@example.test` })}`;
let row: PackageRow;
type Where = { where: Record<string, unknown> };

beforeEach(() => {
  vi.resetAllMocks();
  row = eligiblePackageRow();
  const { providerId, workspaceId } = row;
  db.$transaction.mockImplementation(async (callback: (tx: typeof db) => unknown) => callback(db));
  db.user.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => ({
    id: where.id, role: where.id === providerId ? 'provider' : 'customer', status: 'active',
  }));
  db.user.count.mockImplementation(async ({ where }: Where) => Number(matchesWhere(row.provider, where)));
  db.company.findUnique.mockResolvedValue({ id: workspaceId, ownerId: providerId });
  db.company.count.mockImplementation(async ({ where }: Where) => Number(matchesWhere(row.workspace, where)));
  db.serviceCatalog.findUnique.mockResolvedValue({ id: row.serviceCatalogId, isActive: true });
  db.providerServicePackage.findFirst.mockImplementation(async ({ where }: Where) => (matchesWhere(row, where) ? row : null));
  db.providerServicePackage.findMany.mockImplementation(async ({ where }: { where: { id: { in: string[] }; workspaceId: string } }) =>
    (where.id.in.includes(row.id) && where.workspaceId === row.workspaceId ? [row] : []));
  db.customIntakeForm.findFirst.mockResolvedValue(null);
  db.workspacePipelineStage.findFirst.mockResolvedValue(null);
  db.order.count.mockResolvedValue(0);
  db.order.create.mockImplementation(async ({ data }: { data: object }) => ({ id: 'order-1', ...data }));
  db.order.findUnique.mockResolvedValue(null);
  db.orderContract.create.mockResolvedValue({ id: 'contract-1' });
  db.contractVersion.create.mockResolvedValue({ id: 'version-1' });
});

describe('POST /api/orders/walk-in', () => {
  const walkIn = (over: object = {}) => request(app)
    .post('/api/orders/walk-in').set('Authorization', auth('customer-a', 'customer')).send({
      providerId: row.providerId,
      serviceCatalogId: row.serviceCatalogId,
      description: 'A synthetic walk-in at the front desk.',
      addressId: '44444444-4444-4444-8444-444444444444',
      ...over,
    });

  it('still books an eligible business', async () => {
    const response = await walkIn({ packageId: row.id });
    expect(response.status).toBe(201);
    expect(db.order.create.mock.calls[0][0].data).toMatchObject({
      status: OrderStatus.contracted, matchedPackageId: row.id, matchedWorkspaceId: row.workspaceId,
    });
  });

  it('refuses while the provider is with a customer of their own', async () => {
    db.staffSlotBlock.findFirst.mockResolvedValueOnce({ id: 'appointment-1' });
    const response = await walkIn({ packageId: row.id });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('CAPACITY_EXCEEDED');
    expect(db.order.create).not.toHaveBeenCalled();
  });

  it.each(lostBusinessEligibility)('refuses when %s', async (_name, change) => {
    change(row);
    const response = await walkIn({ packageId: row.id });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('PROVIDER_NOT_ELIGIBLE');
    expect(db.order.create).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });

  it.each([['named', true], ['found by the server', false]])('does not use an archived package that is %s', async (_name, named) => {
    row.archivedAt = new Date();
    const response = await walkIn(named ? { packageId: row.id } : {});
    expect(response.status).toBe(400);
    expect(db.order.create).not.toHaveBeenCalled();
  });
});

describe('POST /api/orders/custom-bundle', () => {
  const custom = { title: 'Custom work', quantity: 1, unitPriceCents: 5000 };
  const bundle = (items: object[]) => request(app)
    .post('/api/orders/custom-bundle').set('Authorization', auth('customer-a', 'customer'))
    .send({ workspaceId: row.workspaceId, serviceCatalogId: row.serviceCatalogId, items });
  const packaged = () => ({ ...custom, packageId: row.id });

  it.each([['with a package', true], ['with custom items only', false]])('still orders from an eligible business %s', async (_name, withPackage) => {
    const response = await bundle(withPackage ? [packaged(), custom] : [custom]);
    expect(response.status).toBe(201);
    expect(db.order.create).toHaveBeenCalledTimes(1);
  });

  it.each(lostBusinessEligibility)('refuses when %s', async (_name, change) => {
    change(row);
    const response = await bundle([custom]);
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ status: 'error', code: 'PROVIDER_NOT_ELIGIBLE' });
    expect(db.order.create).not.toHaveBeenCalled();
  });

  it.each<[string, (target: PackageRow) => void]>([
    ['is switched off', (target) => { target.isActive = false; }],
    ['is archived', (target) => { target.archivedAt = new Date(); }],
    ['belongs to another business', (target) => { target.workspaceId = 'workspace-2'; }],
  ])('refuses an item whose package %s', async (_name, change) => {
    const items = [custom, packaged()];
    const send = { workspaceId: row.workspaceId, serviceCatalogId: row.serviceCatalogId, items };
    change(row);
    const response = await request(app).post('/api/orders/custom-bundle')
      .set('Authorization', auth('customer-a', 'customer')).send(send);
    expect(response.status).toBe(409);
    expect(db.order.create).not.toHaveBeenCalled();
  });
});

describe('PATCH /api/orders/:id/pipeline-stage', () => {
  const move = (order: object, baseStatus: BaseOrderStatus) => {
    db.order.findUnique.mockResolvedValue({
      id: 'order-1', matchedWorkspaceId: row.workspaceId, currentStageId: null, cancelledAt: null,
      orderKind: OrderKind.service_request, ...order,
    });
    db.workspacePipelineStage.findUnique.mockResolvedValue({ id: 'stage-1', workspaceId: row.workspaceId, name: 'Stage', baseStatus });
    return request(app).patch('/api/orders/order-1/pipeline-stage')
      .set('Authorization', auth(row.providerId, 'provider')).send({ stageId: 'stage-1' });
  };
  beforeEach(() => {
    db.contractVersion.findMany.mockResolvedValue([]);
    db.jobRecord.findUnique.mockResolvedValue({ actualStartAt: new Date() });
    db.order.update.mockResolvedValue({ id: 'order-1' });
    db.order.updateMany.mockResolvedValue({ count: 1 });
    db.order.findUniqueOrThrow.mockResolvedValue({ id: 'order-1' });
  });
  const saved = () => [...db.order.update.mock.calls, ...db.order.updateMany.mock.calls].map(([query]) => query);

  const late = [BaseOrderStatus.Accepted, BaseOrderStatus.InProgress, BaseOrderStatus.Completed];
  const notChosen: Array<[string, object]> = [
    ['an unsent draft', { status: OrderStatus.draft }],
    ['a sent request', { status: OrderStatus.submitted }],
    ['an order still in matching', { status: OrderStatus.matching }],
    ['a custom bundle the customer cancelled', { status: OrderStatus.submitted, orderKind: OrderKind.custom_bundle, cancelledAt: new Date() }],
  ];
  it.each(notChosen.flatMap(([name, order]) => late.map((stage) => [stage, name, order] as const)))(
    'does not move to %s: %s', async (stage, _name, order) => {
      const response = await move(order, stage);
      expect(response.status).toBe(409);
      expect(response.body.code).toBe('CUSTOMER_CHOICE_REQUIRED');
      expect(saved()).toEqual([]);
      expect(db.auditLog.create).not.toHaveBeenCalled();
    });

  it.each<[string, object, BaseOrderStatus]>([
    ['keep an order the customer confirmed as accepted', { status: OrderStatus.contracted }, BaseOrderStatus.Accepted],
    ['accept a custom bundle', { status: OrderStatus.submitted, orderKind: OrderKind.custom_bundle }, BaseOrderStatus.Accepted],
    ['accept a custom bundle after review', { status: OrderStatus.matching, orderKind: OrderKind.custom_bundle }, BaseOrderStatus.Accepted],
    ['start an accepted order', { status: OrderStatus.contracted }, BaseOrderStatus.InProgress],
    ['complete a started order', { status: OrderStatus.in_progress }, BaseOrderStatus.Completed],
    ['review a sent request', { status: OrderStatus.submitted }, BaseOrderStatus.InReview],
  ])('still lets the business %s', async (_name, order, stage) => {
    expect((await move(order, stage)).status).toBe(200);
    expect(saved()).toHaveLength(1);
  });

  it.each([[OrderStatus.submitted, 1], [OrderStatus.contracted, 0]])(
    'closes a time proposal of an earlier business when a %s bundle is accepted: %i', async (status, times) => {
      expect((await move({ status, orderKind: OrderKind.custom_bundle }, BaseOrderStatus.Accepted)).status).toBe(200);
      expect(db.bookingTimeProposal.updateMany).toHaveBeenCalledTimes(times);
    });

  it.each(late)('does not move a match to %s before the customer confirms it', async (stage) => {
    const response = await move({ status: OrderStatus.matched }, stage);
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('BOOKING_NOT_CONFIRMED');
    expect(saved()).toEqual([]);
  });

  it.each([BaseOrderStatus.Submitted, BaseOrderStatus.InReview, ...late].flatMap((stage) =>
    [OrderKind.service_request, OrderKind.custom_bundle].map((orderKind) => [orderKind, stage] as const)))(
    'does not reopen a cancelled %s through the stage %s', async (orderKind, stage) => {
      // A Cancelled stage sets the status only, a cancellation by the customer also the time.
      const response = await move({ status: OrderStatus.cancelled, orderKind }, stage);
      expect(response.status).toBe(409);
      expect(response.body.code).toBe('ORDER_CANCELLED');
      expect(saved()).toEqual([]);
    });

  it.each([OrderStatus.matched, OrderStatus.contracted])(
    'keeps the selection of a %s order in an earlier stage, so it can still be accepted', async (status) => {
      expect((await move({ status }, BaseOrderStatus.InReview)).status).toBe(200);
      expect(saved()[0].data).toEqual({ currentStageId: 'stage-1', status });
    });

  it('changes nothing when the order changed in the meantime', async () => {
    db.order.updateMany.mockResolvedValue({ count: 0 });
    const response = await move({ status: OrderStatus.contracted }, BaseOrderStatus.InProgress);
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('ORDER_CHANGED');
    expect(db.order.updateMany.mock.calls[0][0].where).toMatchObject({ status: OrderStatus.contracted, cancelledAt: null });
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });
});
