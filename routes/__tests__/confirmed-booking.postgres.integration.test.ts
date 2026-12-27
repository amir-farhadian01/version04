// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import crypto from 'crypto';
import express from 'express';
import request from 'supertest';
import { MatchAttemptStatus, OrderStatus } from '@prisma/client';
import prisma from '../../lib/db.js';
import ordersRoutes from '../orders.js';
import orderContractsRoutes from '../orderContracts.js';
import { buildProviderWorkspaceFinance } from '../../lib/buildProviderWorkspaceFinance.js';
import { evaluateOrderPaymentGate } from '../../lib/orderPayments.js';
import adminOrdersRoutes from '../adminOrders.js';
import workspacesRoutes from '../workspaces.js';
import { signAccessToken } from '../../lib/jwt.js';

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

const suffix = `confirmed-${Date.now()}`;
const app = express();
app.use(express.json());
app.use('/api/orders/:orderId/contracts', orderContractsRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/workspaces', workspacesRoutes);
app.use('/api/admin/orders', adminOrdersRoutes);

describePostgres('Confirmed booking (PostgreSQL, opt-in disposable target only)', () => {
  const ids = { customer: crypto.randomUUID(), provider: crypto.randomUUID(), catalog: crypto.randomUUID(), pkg: '', workspace: '', product: '' };
  const call = (method: 'get' | 'post', path: string, who: 'customer' | 'provider', body?: object) =>
    request(app)[method](`/api/orders/${path}`)
      .set('Authorization', `Bearer ${signAccessToken({ userId: ids[who], role: who, email: `${who}-${suffix}@example.invalid` })}`)
      .send(body);
  const stock = async () => (await prisma.product.findUniqueOrThrow({ where: { id: ids.product } })).stockQuantity;

  beforeAll(async () => {
    for (const role of ['customer', 'provider'] as const) {
      const email = `${role}-${suffix}@example.invalid`;
      await prisma.user.create({ data: {
        id: ids[role], email, normalizedEmail: email, password: 'synthetic', role, isVerified: true, status: 'active', onboardingInterests: [],
      } });
    }
    ids.workspace = (await prisma.company.create({ data: {
      ownerId: ids.provider, name: `Workspace ${suffix}`, slug: suffix, kycStatus: 'verified', location: { lat: 43.7, lng: -79.4 },
    } })).id;
    await prisma.serviceCatalog.create({ data: { id: ids.catalog, name: suffix, category: 'test', slug: suffix } });
    ids.product = (await prisma.product.create({ data: {
      workspaceId: ids.workspace, name: 'Oil', unit: 'each', unitPrice: 1, stockQuantity: 5,
    } })).id;
    ids.pkg = (await prisma.providerServicePackage.create({ data: {
      providerId: ids.provider, workspaceId: ids.workspace, serviceCatalogId: ids.catalog, name: 'Oil change', finalPrice: 79,
      bom: { create: { productId: ids.product, quantity: 2, snapshotUnitPrice: 1, snapshotCurrency: 'CAD', snapshotProductName: 'Oil', snapshotUnit: 'each' } },
    } })).id;
  });
  afterAll(async () => { await prisma.$disconnect(); });

  it('goes from the choice of the customer to the end of the work without a payment', async () => {
    const scheduledAt = new Date(Date.now() + 86_400_000);
    const { id } = await prisma.order.create({ data: {
      customerId: ids.customer, serviceCatalogId: ids.catalog, schemaSnapshot: {}, answers: {}, photos: [],
      description: 'A synthetic request.', scheduleFlexibility: 'specific', scheduledAt, address: 'Synthetic address',
      status: OrderStatus.matching, phase: 'order',
    } });
    const attempt = await prisma.offerMatchAttempt.create({ data: {
      offerId: id, packageId: ids.pkg, providerId: ids.provider, workspaceId: ids.workspace, score: 1, distanceKm: 1, status: MatchAttemptStatus.accepted,
    } });

    expect((await call('post', `${id}/select-provider`, 'customer', { attemptId: attempt.id })).status).toBe(200);
    const confirmed = {
      status: OrderStatus.contracted, scheduledAt: scheduledAt.toISOString(),
      matchedSummary: { workspace: { name: `Workspace ${suffix}` }, package: { name: 'Oil change', finalPrice: 79 } },
    };
    expect((await call('get', id, 'customer')).body).toMatchObject(confirmed);
    const list = await call('get', 'provider/me', 'provider');
    expect(list.body.items.find((item: { id: string }) => item.id === id)).toMatchObject(confirmed);

    const contract = async (title: string) => {
      const drafted = await call('post', `${id}/contracts/draft`, 'provider', { title, termsMarkdown: 'Synthetic terms.' });
      const versionId = drafted.body.version.id as string;
      expect((await call('post', `${id}/contracts/${versionId}/send`, 'provider')).status).toBe(200);
      return () => call('post', `${id}/contracts/${versionId}/approve`, 'customer');
    };
    const approve = await contract('First');
    const refused = await call('post', `${id}/start-job`, 'provider');
    expect([refused.status, refused.body.code, await stock()]).toEqual([409, 'CONTRACT_NOT_APPROVED', 5]);
    expect((await call('get', id, 'customer')).body.customerContract.currentVersion.status).toBe('sent');
    expect((await approve()).status).toBe(200);

    const starts = await Promise.all([1, 2, 3].map(() => call('post', `${id}/start-job`, 'provider')));
    expect(starts.filter((response) => response.status === 200)).toHaveLength(1);
    expect(await stock()).toBe(3);

    const approveChange = await contract('Change during the work');
    expect((await approveChange()).body.order.status).toBe(OrderStatus.in_progress);
    expect((await call('post', `${id}/start-job`, 'provider')).status).toBe(400);

    expect((await call('post', `${id}/complete`, 'customer')).status).toBe(403);
    expect((await call('post', `${id}/complete`, 'provider')).status).toBe(200);
    expect((await call('get', id, 'customer')).body).toMatchObject({ status: OrderStatus.completed, payment: { status: 'none' } });
    expect(await stock()).toBe(3);
    expect([await prisma.payment.count({ where: { orderId: id } }), await prisma.transaction.count({ where: { customerId: ids.customer } })]).toEqual([0, 0]);
    expect((await call('post', `${id}/review`, 'customer', { rating: 5 })).body.status).toBe(OrderStatus.closed);
  });

  it('a match is confirmed once, by the customer and not by the business', async () => {
    const { id } = await prisma.order.create({ data: {
      customerId: ids.customer, serviceCatalogId: ids.catalog, schemaSnapshot: {}, answers: {}, photos: [],
      description: 'A synthetic request.', scheduleFlexibility: 'asap', address: 'Synthetic address', status: OrderStatus.matched, phase: 'order',
      matchedProviderId: ids.provider, matchedWorkspaceId: ids.workspace, matchedPackageId: ids.pkg,
    } });
    const confirm = (who: 'customer' | 'provider') => call('post', `${id}/confirm-booking`, who, { packageId: ids.pkg });
    expect((await call('post', `${id}/start-job`, 'provider')).status).toBe(400);
    expect((await confirm('provider')).status).toBe(403);
    expect((await call('get', id, 'customer')).body).toMatchObject({ status: 'matched', serviceCatalog: { id: ids.catalog } });
    const answers = await Promise.all([1, 2, 3].map(() => confirm('customer')));
    expect(answers.filter(({ status }) => status === 200)).toHaveLength(1);
    expect(await prisma.order.findUniqueOrThrow({ where: { id }, include: { jobRecord: true } }))
      .toMatchObject({ status: OrderStatus.contracted, phase: 'job', jobRecord: { status: 'scheduled' } });
  });

  it('keeps the price the customer agreed to when the business changes the package', async () => {
    const setPrice = (finalPrice: number, currency = 'CAD') => prisma.providerServicePackage.update({ where: { id: ids.pkg }, data: { finalPrice, currency } });
    const order = (status: OrderStatus, match: object) => prisma.order.create({ data: {
      customerId: ids.customer, serviceCatalogId: ids.catalog, schemaSnapshot: {}, answers: {}, photos: [],
      description: 'A synthetic request.', scheduleFlexibility: 'asap', address: 'Synthetic address', status, phase: 'order', ...match,
    } });
    const match = { matchedProviderId: ids.provider, matchedWorkspaceId: ids.workspace, matchedPackageId: ids.pkg };
    const attempt = (offerId: string, status: MatchAttemptStatus) => prisma.offerMatchAttempt.create({ data: {
      offerId, packageId: ids.pkg, providerId: ids.provider, workspaceId: ids.workspace, score: 1, distanceKm: 1, status,
    } });
    const shown = async (id: string) => (await call('get', id, 'customer')).body.matchedSummary.package.finalPrice as number;
    try {
      const selected = await order(OrderStatus.matching, {});
      const offer = await attempt(selected.id, MatchAttemptStatus.accepted);
      const matched = await order(OrderStatus.matched, match);
      await attempt(matched.id, MatchAttemptStatus.matched);
      const ways = [
        { id: selected.id, path: 'select-provider', body: { attemptId: offer.id } },
        { id: matched.id, path: 'confirm-booking', body: { packageId: ids.pkg } },
      ];

      const oldDraft = (await call('post', `${matched.id}/contracts/draft`, 'provider', { title: 'Old price', termsMarkdown: 'Synthetic terms.' })).body.version;
      const send = (id: string, versionId: string) => call('post', `${id}/contracts/${versionId}/send`, 'provider');
      await setPrice(99);
      for (const { id, path, body } of ways) {
        const refused = await call('post', `${id}/${path}`, 'customer', { ...body, price: 79 });
        const otherCurrency = await call('post', `${id}/${path}`, 'customer', { ...body, price: 99, currency: 'USD' });
        expect([refused, otherCurrency].map((answer) => [answer.status, answer.body.code])).toEqual([[409, 'PRICE_CHANGED'], [409, 'PRICE_CHANGED']]);
        expect(await prisma.order.findUniqueOrThrow({ where: { id }, include: { jobRecord: true } })).toMatchObject({ agreedPrice: null, jobRecord: null });
        expect((await call('post', `${id}/${path}`, 'customer', { ...body, price: 99, currency: 'CAD' })).status).toBe(200);
      }
      const waiting = await order(OrderStatus.matched, match);
      expect((await send(matched.id, oldDraft.id)).body.code).toBe('CONTRACT_PRICE_CHANGED');
      // Sent before the booking was confirmed at another price: the customer cannot approve it any more.
      await prisma.contractVersion.update({ where: { id: oldDraft.id }, data: { status: 'sent', sentById: ids.provider, sentAt: new Date() } });
      const approval = await call('post', `${matched.id}/contracts/${oldDraft.id}/approve`, 'customer');
      expect([approval.status, approval.body.code]).toEqual([409, 'CONTRACT_PRICE_CHANGED']);
      await prisma.orderContract.delete({ where: { orderId: matched.id } });

      await setPrice(150, 'USD');
      for (const { id } of ways) {
        expect(await prisma.order.findUniqueOrThrow({ where: { id } })).toMatchObject({ agreedPrice: 99, agreedCurrency: 'CAD' });
        expect(await shown(id)).toBe(99);
        const drafted = await call('post', `${id}/contracts/draft`, 'provider', { title: 'Contract', termsMarkdown: 'Synthetic terms.' });
        expect(drafted.body.version).toMatchObject({ amount: 99, currency: 'CAD' });
        await prisma.orderContract.delete({ where: { orderId: id } });
      }
      expect(await shown(waiting.id)).toBe(150);

      const { invoices } = await buildProviderWorkspaceFinance(ids.workspace);
      expect(invoices.filter(({ orderId }) => ways.some(({ id }) => id === orderId)).map(({ amount, currency }) => [amount, currency])).toEqual([[99, 'CAD'], [99, 'CAD']]);
      const inbox = await request(app).get(`/api/workspaces/${ids.workspace}/inbox?pageSize=100`)
        .set('Authorization', `Bearer ${signAccessToken({ userId: ids.provider, role: 'provider', email: 'x@example.invalid' })}`);
      const inInbox = (inbox.body.items as { order: { id: string }; package: { finalPrice: number } }[]).filter((item) => ways.some(({ id }) => id === item.order.id));
      expect(inInbox.map((item) => item.package.finalPrice)).toEqual([99, 99]);

      // A payment made for another amount is given back as it was paid; without one, the agreed price is.
      const refunds = async (id: string) => {
        await prisma.order.update({ where: { id }, data: { status: OrderStatus.paid, agreedCurrency: 'USD' } });
        expect((await call('post', `${id}/cancel`, 'customer', { reason: 'Changed my plans' })).status).toBe(200);
        const [refund] = await prisma.transaction.findMany({ where: { category: 'order_payment_refund', description: { contains: id } } });
        return [refund!.amount, refund!.description!.split('currency:')[1]];
      };
      await prisma.transaction.create({ data: {
        customerId: ids.customer, type: 'income', amount: 88, category: 'order_payment_capture', description: `order:${selected.id}|currency:CAD|`,
      } });
      await prisma.transaction.create({ data: {
        customerId: ids.customer, type: 'income', amount: 70, category: 'order_payment_session', description: `order:${selected.id}|currency:CAD|`,
      } });
      expect(await refunds(selected.id)).toEqual([88, 'CAD']);
      expect(await refunds(matched.id)).toEqual([99, 'USD']);

      // An approved contract that confirms the booking fixes the price that is in the contract.
      const drafted = await call('post', `${waiting.id}/contracts/draft`, 'provider', { title: 'Contract', termsMarkdown: 'Synthetic terms.' });
      expect((await call('post', `${waiting.id}/contracts/${drafted.body.version.id}/send`, 'provider')).status).toBe(200);
      await setPrice(200);
      expect((await call('post', `${waiting.id}/contracts/${drafted.body.version.id}/approve`, 'customer')).status).toBe(200);
      expect(await prisma.order.findUniqueOrThrow({ where: { id: waiting.id } })).toMatchObject({ status: 'contracted', agreedPrice: 150, agreedCurrency: 'USD' });
      expect(await evaluateOrderPaymentGate(waiting.id)).toMatchObject({ ok: true, amount: 150, currency: 'USD' });

      // Another match by an admin starts again: the customer sees the new price, and the old contract unlocks no payment.
      const admin = crypto.randomUUID();
      await prisma.user.create({ data: {
        id: admin, email: `${admin}@example.invalid`, normalizedEmail: `${admin}@example.invalid`, password: 'synthetic', role: 'owner', isVerified: true, status: 'active', onboardingInterests: [],
      } });
      const override = await request(app).post(`/api/admin/orders/${waiting.id}/match-override`)
        .set('Authorization', `Bearer ${signAccessToken({ userId: admin, role: 'owner', email: `${admin}@example.invalid` })}`).send({ packageId: ids.pkg });
      expect(override.status).toBe(200);
      expect(await shown(waiting.id)).toBe(200);
      expect((await call('post', `${waiting.id}/confirm-booking`, 'customer', { packageId: ids.pkg, price: 200, currency: 'CAD' })).status).toBe(200);
      expect((await evaluateOrderPaymentGate(waiting.id)).ok).toBe(false);
    } finally {
      await setPrice(79);
    }
  });

  it('keeps the stock and the booking when a material is missing', async () => {
    await prisma.product.update({ where: { id: ids.product }, data: { stockQuantity: 1 } });
    const { id } = await prisma.order.create({ data: {
      customerId: ids.customer, serviceCatalogId: ids.catalog, schemaSnapshot: {}, answers: {}, photos: [],
      description: 'A synthetic request.', scheduleFlexibility: 'asap', address: 'Synthetic address', status: OrderStatus.contracted, phase: 'job',
      matchedProviderId: ids.provider, matchedWorkspaceId: ids.workspace, matchedPackageId: ids.pkg,
    } });
    expect((await call('post', `${id}/start-job`, 'provider')).body.code).toBe('INSUFFICIENT_STOCK');
    expect(await stock()).toBe(1);
    expect((await prisma.order.findUniqueOrThrow({ where: { id } })).status).toBe(OrderStatus.contracted);
  });
});
