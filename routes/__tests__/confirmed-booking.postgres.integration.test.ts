// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import crypto from 'crypto';
import express from 'express';
import request from 'supertest';
import { MatchAttemptStatus, OrderStatus } from '@prisma/client';
import prisma from '../../lib/db.js';
import ordersRoutes from '../orders.js';
import orderContractsRoutes from '../orderContracts.js';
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
