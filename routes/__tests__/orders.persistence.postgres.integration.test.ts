// @vitest-environment node
import { afterAll, describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { MatchAttemptStatus, OrderPhase, OrderStatus } from '@prisma/client';
import prisma from '../../lib/db.js';
import ordersRoutes from '../orders.js';
import { signAccessToken } from '../../lib/jwt.js';

const databaseUrl = process.env.DATABASE_URL;
const enabled = process.env.RUN_POSTGRES_ORDER_SELECTION === '1';
const isolatedTarget = (() => {
  if (!databaseUrl) return false;
  try {
    const target = new URL(databaseUrl);
    return target.hostname === '127.0.0.1' && target.pathname.slice(1).startsWith('cycle');
  } catch {
    return false;
  }
})();

const describePostgres = enabled && isolatedTarget ? describe : describe.skip;
const suffix = `order-selection-${Date.now()}`;
const created = { userIds: [] as string[], companyIds: [] as string[], catalogIds: [] as string[], orderIds: [] as string[] };

const app = express();
app.use(express.json());
app.use('/api/orders', ordersRoutes);

function tokenFor(userId: string, role: string) {
  return signAccessToken({ userId, role, email: `${userId}@example.invalid` });
}

describePostgres('order selection persistence (PostgreSQL, opt-in disposable target only)', () => {
  afterAll(async () => {
    if (created.orderIds.length) await prisma.order.deleteMany({ where: { id: { in: created.orderIds } } });
    if (created.companyIds.length) await prisma.providerServicePackage.deleteMany({ where: { workspaceId: { in: created.companyIds } } });
    if (created.companyIds.length) await prisma.company.deleteMany({ where: { id: { in: created.companyIds } } });
    if (created.catalogIds.length) await prisma.serviceCatalog.deleteMany({ where: { id: { in: created.catalogIds } } });
    await prisma.user.deleteMany({ where: { id: { in: created.userIds } } });
    await prisma.$disconnect();
  });

  it('persists owner selection, denies a non-owner without mutation, and rejects a repeat', async () => {
    const customerA = await prisma.user.create({ data: { email: `a-${suffix}@example.invalid`, normalizedEmail: `a-${suffix}@example.invalid`, role: 'customer', onboardingInterests: [] } });
    const customerB = await prisma.user.create({ data: { email: `b-${suffix}@example.invalid`, normalizedEmail: `b-${suffix}@example.invalid`, role: 'customer', onboardingInterests: [] } });
    const providerA = await prisma.user.create({ data: { email: `p-${suffix}@example.invalid`, normalizedEmail: `p-${suffix}@example.invalid`, role: 'provider', isVerified: true, status: 'active', onboardingInterests: [] } });
    const providerB = await prisma.user.create({ data: { email: `q-${suffix}@example.invalid`, normalizedEmail: `q-${suffix}@example.invalid`, role: 'provider', onboardingInterests: [] } });
    created.userIds.push(customerA.id, customerB.id, providerA.id, providerB.id);

    const workspace = await prisma.company.create({ data: { ownerId: providerA.id, name: `Workspace ${suffix}`, slug: `ws-${suffix}`, kycStatus: 'verified' } });
    created.companyIds.push(workspace.id);
    const catalog = await prisma.serviceCatalog.create({ data: { name: `Catalog ${suffix}`, category: 'test', slug: `catalog-${suffix}` } });
    created.catalogIds.push(catalog.id);
    const servicePackage = await prisma.providerServicePackage.create({ data: { providerId: providerA.id, workspaceId: workspace.id, serviceCatalogId: catalog.id, name: `Package ${suffix}`, finalPrice: 100, bookingMode: 'booking' } });
    const order = await prisma.order.create({ data: { customerId: customerA.id, serviceCatalogId: catalog.id, schemaSnapshot: {}, answers: {}, photos: [], description: 'Synthetic PostgreSQL persistence regression.', scheduleFlexibility: 'asap', address: 'Synthetic address', status: OrderStatus.matching, phase: OrderPhase.offer, matchingExpiresAt: new Date(Date.now() + 3_600_000) } });
    created.orderIds.push(order.id);
    const chosen = await prisma.offerMatchAttempt.create({ data: { offerId: order.id, packageId: servicePackage.id, providerId: providerA.id, workspaceId: workspace.id, status: MatchAttemptStatus.accepted, score: 1 } });
    const other = await prisma.offerMatchAttempt.create({ data: { offerId: order.id, packageId: servicePackage.id, providerId: providerB.id, workspaceId: workspace.id, status: MatchAttemptStatus.invited, score: 2 } });

    const denied = await request(app).post(`/api/orders/${order.id}/select-provider`).set('Authorization', `Bearer ${tokenFor(customerB.id, 'customer')}`).send({ attemptId: chosen.id });
    expect(denied.status).toBe(403);
    await expect(prisma.order.findUniqueOrThrow({ where: { id: order.id } })).resolves.toMatchObject({ status: OrderStatus.matching });

    const selected = await request(app).post(`/api/orders/${order.id}/select-provider`).set('Authorization', `Bearer ${tokenFor(customerA.id, 'customer')}`).send({ attemptId: chosen.id });
    expect(selected.status).toBe(200);
    const persisted = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: { jobRecord: true } });
    const attempts = await prisma.offerMatchAttempt.findMany({ where: { offerId: order.id }, orderBy: { score: 'asc' } });
    const audit = await prisma.auditLog.findFirst({ where: { actorId: customerA.id, resourceId: order.id, action: 'ORDER_CUSTOMER_SELECTED_PROVIDER' } });
    expect(persisted).toMatchObject({ status: OrderStatus.contracted, matchedProviderId: providerA.id, matchedPackageId: servicePackage.id, matchedWorkspaceId: workspace.id });
    expect(persisted.jobRecord).not.toBeNull();
    expect(attempts).toEqual(expect.arrayContaining([expect.objectContaining({ id: chosen.id, status: MatchAttemptStatus.matched }), expect.objectContaining({ id: other.id, status: MatchAttemptStatus.superseded })]));
    expect(audit).not.toBeNull();

    const repeated = await request(app).post(`/api/orders/${order.id}/select-provider`).set('Authorization', `Bearer ${tokenFor(customerA.id, 'customer')}`).send({ attemptId: chosen.id });
    expect(repeated.status).toBe(400);
  });

  it('creates a request through the API, excludes an out-of-range provider, and persists bilateral selection', async () => {
    const customer = await prisma.user.create({ data: { email: `customer-${suffix}@example.invalid`, normalizedEmail: `customer-${suffix}@example.invalid`, role: 'customer', onboardingInterests: [] } });
    const localProvider = await prisma.user.create({ data: { email: `local-${suffix}@example.invalid`, normalizedEmail: `local-${suffix}@example.invalid`, role: 'provider', isVerified: true, status: 'active', onboardingInterests: [] } });
    const remoteProvider = await prisma.user.create({ data: { email: `remote-${suffix}@example.invalid`, normalizedEmail: `remote-${suffix}@example.invalid`, role: 'provider', isVerified: true, status: 'active', onboardingInterests: [] } });
    created.userIds.push(customer.id, localProvider.id, remoteProvider.id);

    const catalog = await prisma.serviceCatalog.create({ data: { name: `Quote catalog ${suffix}`, category: 'test', slug: `quote-catalog-${suffix}` } });
    created.catalogIds.push(catalog.id);
    const localWorkspace = await prisma.company.create({ data: { ownerId: localProvider.id, name: `Local ${suffix}`, slug: `local-${suffix}`, kycStatus: 'verified', location: { lat: 43.7000, lng: -79.4000 } } });
    const remoteWorkspace = await prisma.company.create({ data: { ownerId: remoteProvider.id, name: `Remote ${suffix}`, slug: `remote-${suffix}`, kycStatus: 'verified', location: { lat: 44.7000, lng: -79.4000 } } });
    created.companyIds.push(localWorkspace.id, remoteWorkspace.id);
    await prisma.providerServicePackage.createMany({ data: [
      { providerId: localProvider.id, workspaceId: localWorkspace.id, serviceCatalogId: catalog.id, name: `Local quote ${suffix}`, finalPrice: 100, bookingMode: 'quote_first' },
      { providerId: remoteProvider.id, workspaceId: remoteWorkspace.id, serviceCatalogId: catalog.id, name: `Remote quote ${suffix}`, finalPrice: 100, bookingMode: 'quote_first' },
    ] });

    const draft = await request(app).post('/api/orders/draft').set('Authorization', `Bearer ${tokenFor(customer.id, 'customer')}`).send({ serviceCatalogId: catalog.id, entryPoint: 'wizard', prefill: { description: 'Synthetic local service request.', address: 'Synthetic local address', locationLat: 43.7000, locationLng: -79.4000 } });
    expect(draft.status).toBe(201);
    const orderId = draft.body.id as string;
    created.orderIds.push(orderId);

    const submitted = await request(app).post(`/api/orders/draft/${orderId}/submit`).set('Authorization', `Bearer ${tokenFor(customer.id, 'customer')}`).send({});
    expect(submitted.status).toBe(200);
    expect(submitted.body.matchOutcome).toMatchObject({ mode: 'round_robin_invited', invitedCount: 1 });

    const attempts = await prisma.offerMatchAttempt.findMany({ where: { offerId: orderId } });
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({ providerId: localProvider.id });

    const accepted = await request(app).post(`/api/orders/${orderId}/accept-invite`).set('Authorization', `Bearer ${tokenFor(localProvider.id, 'provider')}`).send({ accepted: true });
    expect(accepted.status).toBe(200);
    const chosen = await request(app).post(`/api/orders/${orderId}/select-provider`).set('Authorization', `Bearer ${tokenFor(customer.id, 'customer')}`).send({ attemptId: accepted.body.attemptId });
    expect(chosen.status).toBe(200);

    const customerRead = await request(app).get(`/api/orders/${orderId}`).set('Authorization', `Bearer ${tokenFor(customer.id, 'customer')}`);
    const providerRead = await request(app).get(`/api/orders/${orderId}`).set('Authorization', `Bearer ${tokenFor(localProvider.id, 'provider')}`);
    expect(customerRead.status).toBe(200);
    expect(providerRead.status).toBe(200);
    expect(customerRead.body).toMatchObject({ status: OrderStatus.contracted, matchedProviderId: localProvider.id, matchedWorkspaceId: localWorkspace.id });
    expect(providerRead.body).toMatchObject({ status: OrderStatus.contracted, matchedProviderId: localProvider.id, matchedWorkspaceId: localWorkspace.id });
  });
});
