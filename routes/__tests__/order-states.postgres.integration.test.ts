// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import crypto from 'crypto';
import express from 'express';
import request from 'supertest';
import { BookingMode, ContractVersionStatus, MatchAttemptStatus, OrderKind, OrderStatus } from '@prisma/client';
import prisma from '../../lib/db.js';
import adminOrdersRoutes from '../adminOrders.js';
import ordersRoutes from '../orders.js';
import orderContractsRoutes from '../orderContracts.js';
import orderPaymentsRoutes from '../orderPayments.js';
import { CONTRACT_TEMPLATE_DEFINITIONS } from '../../lib/contractTemplateCatalog.js';
import { signAccessToken } from '../../lib/jwt.js';

const capture = vi.hoisted(() => vi.fn());
vi.mock('../../lib/stripeService.js', () => ({ capturePaymentForOrder: capture, initiatePaymentForOrder: vi.fn() }));
vi.mock('../../lib/paymentProvider.js', () => ({
  paymentProviders: { stripe: { availability: () => ({ enabled: true }) } },
}));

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

const suffix = `states-${Date.now()}`;
const app = express();
app.use(express.json());
app.use('/api/admin/orders', adminOrdersRoutes);
app.use('/api/orders/:orderId/contracts', orderContractsRoutes);
app.use('/api/orders/:orderId/payments', orderPaymentsRoutes);
app.use('/api/orders', ordersRoutes);

describePostgres('States of an order (PostgreSQL, opt-in disposable target only)', () => {
  const ids = { customer: crypto.randomUUID(), provider: crypto.randomUUID(), admin: crypto.randomUUID(), catalog: '', workspace: '', pkg: '' };
  const roles = { customer: 'customer', provider: 'provider', admin: 'owner' } as const;
  const call = (path: string, as: keyof typeof roles, body: object = {}) => request(app).post(`/api/${path}`)
    .set('Authorization', `Bearer ${signAccessToken({ userId: ids[as], role: roles[as], email: `${ids[as]}@example.invalid` })}`)
    .send(body);
  const order = (status: OrderStatus, more: object = {}) => prisma.order.create({ data: {
    customerId: ids.customer, serviceCatalogId: ids.catalog, schemaSnapshot: {}, answers: {}, photos: [], description: 'A synthetic request.',
    scheduleFlexibility: 'asap', address: 'Synthetic address', locationLat: 43.7, locationLng: -79.4, status,
    matchedProviderId: ids.provider, matchedWorkspaceId: ids.workspace, matchedPackageId: ids.pkg, ...more,
  } });
  const approvedContract = async (orderId: string) => {
    const { id } = await prisma.orderContract.create({ data: { orderId } });
    const version = await prisma.contractVersion.create({ data: {
      contractId: id, versionNumber: 1, status: ContractVersionStatus.approved, title: 'Contract', termsMarkdown: 'Terms', amount: 79, currency: 'CAD',
    } });
    await prisma.orderContract.update({ where: { id }, data: { currentVersionId: version.id } });
  };
  const statusOf = async (id: string) => (await prisma.order.findUniqueOrThrow({ where: { id } })).status;
  const captures = (id: string) => prisma.transaction.count({ where: { category: 'order_payment_capture', description: { startsWith: `order:${id}|` } } });

  beforeAll(async () => {
    for (const as of ['customer', 'provider', 'admin'] as const) {
      await prisma.user.create({ data: {
        id: ids[as], email: `${ids[as]}@example.invalid`, normalizedEmail: `${ids[as]}@example.invalid`, password: 'synthetic',
        role: roles[as], isVerified: true, status: 'active', onboardingInterests: [],
      } });
    }
    ids.catalog = (await prisma.serviceCatalog.create({ data: { name: suffix, category: 'test', slug: suffix } })).id;
    ids.workspace = (await prisma.company.create({ data: {
      ownerId: ids.provider, name: suffix, slug: suffix, kycStatus: 'verified', location: { lat: 43.7, lng: -79.4 },
    } })).id;
    ids.pkg = (await prisma.providerServicePackage.create({ data: {
      providerId: ids.provider, workspaceId: ids.workspace, serviceCatalogId: ids.catalog, name: suffix, finalPrice: 79,
      bookingMode: BookingMode.quote_first, maxDailyBookings: 100,
    } })).id;
  });
  afterAll(async () => { await prisma.$disconnect(); });

  it('does not confirm a booking while the business is being suspended', async () => {
    const { id } = await order(OrderStatus.matched);
    await prisma.offerMatchAttempt.create({ data: {
      offerId: id, packageId: ids.pkg, providerId: ids.provider, workspaceId: ids.workspace, status: MatchAttemptStatus.matched, score: 1,
    } });
    let answered = false;
    let confirming: Promise<request.Response> | undefined;
    try {
      await prisma.$transaction(async (tx) => {
        await tx.user.update({ where: { id: ids.provider }, data: { status: 'suspended' } });
        confirming = call(`orders/${id}/confirm-booking`, 'customer', { packageId: ids.pkg }).then((response) => { answered = true; return response; });
        await new Promise((resolve) => { setTimeout(resolve, 500); });
        expect(answered).toBe(false);
      });
      const response = await confirming!;
      expect([response.status, response.body.code]).toEqual([409, 'PROVIDER_NOT_ELIGIBLE']);
      expect(await statusOf(id)).toBe(OrderStatus.matched);
    } finally {
      await prisma.user.update({ where: { id: ids.provider }, data: { status: 'active' } });
    }
  });

  it('records a payment without moving work that has started or an order that was cancelled', async () => {
    capture.mockResolvedValue({ success: true });
    const [waiting, started, cancelled] = [await order(OrderStatus.contracted), await order(OrderStatus.in_progress), await order(OrderStatus.contracted)];
    for (const { id } of [waiting, started, cancelled]) await approvedContract(id);

    expect((await call(`orders/${waiting.id}/payments/confirm`, 'customer')).body.status).toBe('paid');
    expect((await call(`orders/${started.id}/payments/confirm`, 'customer')).body.status).toBe('in_progress');
    capture.mockImplementation(async () => {
      await prisma.order.update({ where: { id: cancelled.id }, data: { status: OrderStatus.cancelled } });
      return { success: true };
    });
    expect((await call(`orders/${cancelled.id}/payments/confirm`, 'customer')).body.status).toBe('cancelled');
    expect(await Promise.all([waiting, started, cancelled].map(({ id }) => statusOf(id)))).toEqual(['paid', 'in_progress', 'cancelled']);
    expect(await Promise.all([waiting, started, cancelled].map(({ id }) => captures(id)))).toEqual([1, 1, 1]);
    expect((await call(`orders/${started.id}/payments/session`, 'customer')).body.code).toBe('ALREADY_PAID');
  });

  it('matches another business only before a payment and before the work starts', async () => {
    const match = (id: string) => call(`admin/orders/${id}/match-override`, 'admin', { packageId: ids.pkg });
    for (const status of [OrderStatus.draft, OrderStatus.paid, OrderStatus.in_progress, OrderStatus.completed, OrderStatus.disputed, OrderStatus.cancelled]) {
      const { id } = await order(status);
      expect([status, (await match(id)).status, await statusOf(id)]).toEqual([status, 409, status]);
    }
    const paid = await order(OrderStatus.contracted);
    await prisma.transaction.create({ data: {
      customerId: ids.customer, type: 'income', amount: 79, category: 'order_payment_capture', description: `order:${paid.id}|currency:CAD|`,
    } });
    expect((await match(paid.id)).status).toBe(409);
    // The money was taken, but the order was not saved after it.
    const interrupted = await order(OrderStatus.contracted, { payment: { create: { amount: 7900, commission: 0, deduction: 0, status: 'captured' } } });
    await approvedContract(interrupted.id);
    expect((await match(interrupted.id)).status).toBe(409);
    expect((await call(`orders/${interrupted.id}/payments/session`, 'customer')).body.code).toBe('ALREADY_PAID');
    const booked = await order(OrderStatus.contracted, { jobRecord: { create: { status: 'scheduled' } } });
    expect((await match(booked.id)).status).toBe(200);
    expect(await prisma.jobRecord.count({ where: { orderId: booked.id } })).toBe(0);
  });

  it('writes the total of a custom bundle into its contract', async () => {
    const item = (totalPriceCents: number, currency: string) => ({ title: `Item ${totalPriceCents}`, unitPriceCents: totalPriceCents, totalPriceCents, packageSnapshot: { currency } });
    const bundle = (...items: ReturnType<typeof item>[]) => order(OrderStatus.submitted, {
      matchedPackageId: null, orderKind: OrderKind.custom_bundle, lineItems: { create: items },
    });
    const draft = async (id: string, more: object = {}) => {
      const response = await call(`orders/${id}/contracts/draft`, 'provider', { title: 'Contract', termsMarkdown: 'Synthetic terms.', ...more });
      expect(response.ok).toBe(true);
      return [response.body.version.amount, response.body.version.currency];
    };
    const { id } = await bundle(item(7950, 'USD'), item(2000, 'USD'));
    expect(await draft(id)).toEqual([99.5, 'USD']);
    expect(await draft(id, { amount: 90, currency: 'USD' })).toEqual([90, 'USD']);
    const template = await call(`orders/${id}/contracts/draft-from-template`, 'provider', { templateId: CONTRACT_TEMPLATE_DEFINITIONS[0]!.id });
    expect(template.body.version).toMatchObject({ amount: 99.5, currency: 'USD' });
    expect(`${template.body.version.termsMarkdown}${template.body.version.scopeSummary}`).toContain('99.50 USD');
    expect(`${template.body.version.termsMarkdown}${template.body.version.scopeSummary}`).toContain('Item 7950, Item 2000');
    expect((await draft((await bundle(item(100, 'USD'), item(100, 'CAD'))).id))[0]).toBeNull();
  });
});
