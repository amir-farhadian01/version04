// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { MatchAttemptStatus, OrderPhase, OrderStatus, QuoteStatus } from '@prisma/client';
import prisma from '../../lib/db.js';
import ordersRoutes from '../orders.js';
import quotesRoutes from '../quotes.js';
import { signAccessToken } from '../../lib/jwt.js';

// Opt-in, like orders.persistence: a disposable loopback database named cycle* only.
const enabled = process.env.RUN_POSTGRES_ORDER_SELECTION === '1';
const isolatedTarget = (() => {
  try {
    const target = new URL(process.env.DATABASE_URL ?? '');
    return target.hostname === '127.0.0.1' && target.pathname.slice(1).startsWith('cycle');
  } catch {
    return false;
  }
})();
const describePostgres = enabled && isolatedTarget ? describe : describe.skip;

const suffix = `eligibility-${Date.now()}`;
const app = express();
app.use(express.json());
app.use('/api/orders', ordersRoutes);
app.use('/api/quotes', quotesRoutes); // not mounted in server.ts yet

describePostgres('BOOKING-ELIG-002 (PostgreSQL, opt-in disposable target only)', () => {
  const ids = { customer: '', provider: '', workspace: '', catalog: '', pkg: '' };
  let token = '';

  const newUser = (name: string, role: 'customer' | 'provider') => prisma.user.create({ data: {
    email: `${name}-${suffix}@example.invalid`, normalizedEmail: `${name}-${suffix}@example.invalid`,
    role, isVerified: true, status: 'active', onboardingInterests: [],
  } });
  const newOrder = (status: OrderStatus, matched = false) => prisma.order.create({ data: {
    customerId: ids.customer, serviceCatalogId: ids.catalog, schemaSnapshot: {}, answers: {}, photos: [],
    description: 'Synthetic booking eligibility regression.', scheduleFlexibility: 'asap', address: 'Synthetic address',
    status, phase: OrderPhase.offer, matchingExpiresAt: new Date(Date.now() + 3_600_000),
    ...(matched ? { matchedProviderId: ids.provider, matchedWorkspaceId: ids.workspace, matchedPackageId: ids.pkg } : {}),
  } });
  const post = (path: string, body: object = {}) => request(app)
    .post(path).set('Authorization', `Bearer ${token}`).send(body);

  const rules: Array<[string, () => Promise<unknown>, () => Promise<unknown>]> = [
    ['inactive package',
      () => prisma.providerServicePackage.update({ where: { id: ids.pkg }, data: { isActive: false } }),
      () => prisma.providerServicePackage.update({ where: { id: ids.pkg }, data: { isActive: true } })],
    ['archived package',
      () => prisma.providerServicePackage.update({ where: { id: ids.pkg }, data: { archivedAt: new Date() } }),
      () => prisma.providerServicePackage.update({ where: { id: ids.pkg }, data: { archivedAt: null } })],
    ['unverified business',
      () => prisma.company.update({ where: { id: ids.workspace }, data: { kycStatus: 'rejected' } }),
      () => prisma.company.update({ where: { id: ids.workspace }, data: { kycStatus: 'verified' } })],
    ['unverified provider',
      () => prisma.user.update({ where: { id: ids.provider }, data: { isVerified: false } }),
      () => prisma.user.update({ where: { id: ids.provider }, data: { isVerified: true } })],
    ['suspended provider',
      () => prisma.user.update({ where: { id: ids.provider }, data: { status: 'suspended' } }),
      () => prisma.user.update({ where: { id: ids.provider }, data: { status: 'active' } })],
  ];

  beforeAll(async () => {
    ids.customer = (await newUser('customer', 'customer')).id;
    ids.provider = (await newUser('provider', 'provider')).id;
    ids.workspace = (await prisma.company.create({ data: {
      ownerId: ids.provider, name: `Workspace ${suffix}`, slug: suffix, kycStatus: 'verified', location: { lat: 43.7, lng: -79.4 },
    } })).id;
    ids.catalog = (await prisma.serviceCatalog.create({ data: { name: suffix, category: 'test', slug: suffix } })).id;
    ids.pkg = (await prisma.providerServicePackage.create({ data: {
      providerId: ids.provider, workspaceId: ids.workspace, serviceCatalogId: ids.catalog,
      name: suffix, finalPrice: 100, bookingMode: 'quote_first',
    } })).id;
    token = signAccessToken({ userId: ids.customer, role: 'customer', email: `customer-${suffix}@example.invalid` });
  });

  afterAll(async () => {
    await prisma.order.deleteMany({ where: { customerId: ids.customer } });
    await prisma.providerServicePackage.deleteMany({ where: { id: ids.pkg } });
    await prisma.company.deleteMany({ where: { id: ids.workspace } });
    await prisma.serviceCatalog.deleteMany({ where: { id: ids.catalog } });
    await prisma.user.deleteMany({ where: { id: { in: [ids.customer, ids.provider] } } });
    await prisma.$disconnect();
  });

  it('keeps the order and every offer open on a refused selection, then books an eligible business', async () => {
    const order = await newOrder(OrderStatus.matching);
    const attempt = (status: MatchAttemptStatus) => prisma.offerMatchAttempt.create({ data: {
      offerId: order.id, packageId: ids.pkg, providerId: ids.provider, workspaceId: ids.workspace, status, score: 1,
    } });
    const chosen = await attempt(MatchAttemptStatus.accepted);
    const other = await attempt(MatchAttemptStatus.accepted);
    const state = async () => ({
      order: await prisma.order.findUniqueOrThrow({ where: { id: order.id } }),
      attempts: await prisma.offerMatchAttempt.findMany({ where: { offerId: order.id }, orderBy: { id: 'asc' } }),
      jobs: await prisma.jobRecord.count({ where: { orderId: order.id } }),
    });
    const before = await state();

    for (const [name, lose, restore] of rules) {
      await lose();
      const refused = await post(`/api/orders/${order.id}/select-provider`, { attemptId: chosen.id });
      expect([name, refused.status, refused.body.code]).toEqual([name, 409, 'PROVIDER_NOT_ELIGIBLE']);
      expect(await state()).toEqual(before);
      await restore();
    }

    expect((await post(`/api/orders/${order.id}/select-provider`, { attemptId: chosen.id })).status).toBe(200);
    const after = await state();
    expect(after.order).toMatchObject({ status: OrderStatus.contracted, matchedProviderId: ids.provider });
    expect(after.attempts.find((a) => a.id === other.id)?.status).toBe(MatchAttemptStatus.superseded);
  });

  it('refuses a reorder, and the later submit of a reorder draft', async () => {
    const original = await newOrder(OrderStatus.completed, true);
    const drafts = () => prisma.order.count({ where: { originalOrderId: original.id } });

    for (const [name, lose, restore] of rules) {
      await lose();
      const refused = await post(`/api/orders/${original.id}/reorder`);
      expect([name, refused.status, await drafts()]).toEqual([name, 409, 0]);
      await restore();
    }

    const created = await post(`/api/orders/${original.id}/reorder`);
    expect(created.status).toBe(201);
    const draftId = created.body.data.id as string;

    for (const [name, lose, restore] of rules) {
      await lose();
      const refused = await post(`/api/orders/draft/${draftId}/submit`);
      const draft = await prisma.order.findUniqueOrThrow({ where: { id: draftId } });
      expect([name, refused.status, draft.status]).toEqual([name, 409, OrderStatus.draft]);
      await restore();
    }

    // The refused draft must not block a new request for the same service.
    const fresh = await post('/api/orders/draft', {
      serviceCatalogId: ids.catalog, entryPoint: 'wizard',
      prefill: { description: 'A new request for any other business.', address: 'Synthetic address' },
    });
    expect(fresh.status).toBe(201);
    expect(fresh.body.id).not.toBe(draftId);
    expect(fresh.body.matchedProviderId).toBeNull();
    await rules[2][1]();
    expect((await post(`/api/orders/draft/${draftId}/submit`)).status).toBe(409);
    expect((await post(`/api/orders/draft/${fresh.body.id}/submit`)).status).toBe(200);
    await rules[2][2]();

    expect((await post(`/api/orders/draft/${draftId}/submit`)).status).toBe(200);
  });

  it('refuses to accept a quote and leaves it open', async () => {
    const order = await newOrder(OrderStatus.matching, true);
    const quote = await prisma.quote.create({ data: {
      orderId: order.id, workspaceId: ids.workspace, createdById: ids.provider, status: QuoteStatus.SENT,
      title: 'Synthetic quote', lineItems: [], subtotal: 1000, tax: 0, total: 1000,
    } });

    for (const [name, lose, restore] of rules) {
      await lose();
      const refused = await post(`/api/quotes/${quote.id}/accept`);
      const [current, currentOrder] = await Promise.all([
        prisma.quote.findUniqueOrThrow({ where: { id: quote.id } }),
        prisma.order.findUniqueOrThrow({ where: { id: order.id } }),
      ]);
      expect([name, refused.status, current.status, currentOrder.status])
        .toEqual([name, 409, QuoteStatus.SENT, OrderStatus.matching]);
      await restore();
    }

    // An old quote must not reopen a cancelled order.
    await prisma.order.update({ where: { id: order.id }, data: { status: OrderStatus.cancelled } });
    expect((await post(`/api/quotes/${quote.id}/accept`)).status).toBe(409);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe(OrderStatus.cancelled);
    await prisma.order.update({ where: { id: order.id }, data: { status: OrderStatus.matching } });

    expect((await post(`/api/quotes/${quote.id}/accept`)).status).toBe(200);
    const contract = await prisma.orderContract.findUniqueOrThrow({ where: { orderId: order.id } });
    expect(contract.currentVersionId).not.toBeNull();
    expect(await prisma.order.findUniqueOrThrow({ where: { id: order.id } }))
      .toMatchObject({ status: OrderStatus.contracted, budget: 1000 });
  });
});
