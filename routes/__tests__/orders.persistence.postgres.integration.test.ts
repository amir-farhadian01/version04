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
const created = { userIds: [] as string[], companyId: '', catalogId: '', orderId: '' };

const app = express();
app.use(express.json());
app.use('/api/orders', ordersRoutes);

function tokenFor(userId: string, role: string) {
  return signAccessToken({ userId, role, email: `${userId}@example.invalid` });
}

describePostgres('order selection persistence (PostgreSQL, opt-in disposable target only)', () => {
  afterAll(async () => {
    if (!created.orderId) return;
    await prisma.order.delete({ where: { id: created.orderId } });
    await prisma.providerServicePackage.deleteMany({ where: { workspaceId: created.companyId } });
    await prisma.company.delete({ where: { id: created.companyId } });
    await prisma.serviceCatalog.delete({ where: { id: created.catalogId } });
    await prisma.user.deleteMany({ where: { id: { in: created.userIds } } });
    await prisma.$disconnect();
  });

  it('persists owner selection, denies a non-owner without mutation, and rejects a repeat', async () => {
    const customerA = await prisma.user.create({ data: { email: `a-${suffix}@example.invalid`, normalizedEmail: `a-${suffix}@example.invalid`, role: 'customer', onboardingInterests: [] } });
    const customerB = await prisma.user.create({ data: { email: `b-${suffix}@example.invalid`, normalizedEmail: `b-${suffix}@example.invalid`, role: 'customer', onboardingInterests: [] } });
    const providerA = await prisma.user.create({ data: { email: `p-${suffix}@example.invalid`, normalizedEmail: `p-${suffix}@example.invalid`, role: 'provider', onboardingInterests: [] } });
    const providerB = await prisma.user.create({ data: { email: `q-${suffix}@example.invalid`, normalizedEmail: `q-${suffix}@example.invalid`, role: 'provider', onboardingInterests: [] } });
    created.userIds.push(customerA.id, customerB.id, providerA.id, providerB.id);

    const workspace = await prisma.company.create({ data: { ownerId: providerA.id, name: `Workspace ${suffix}`, slug: `ws-${suffix}` } });
    created.companyId = workspace.id;
    const catalog = await prisma.serviceCatalog.create({ data: { name: `Catalog ${suffix}`, category: 'test', slug: `catalog-${suffix}` } });
    created.catalogId = catalog.id;
    const servicePackage = await prisma.providerServicePackage.create({ data: { providerId: providerA.id, workspaceId: workspace.id, serviceCatalogId: catalog.id, name: `Package ${suffix}`, finalPrice: 100, bookingMode: 'booking' } });
    const order = await prisma.order.create({ data: { customerId: customerA.id, serviceCatalogId: catalog.id, schemaSnapshot: {}, answers: {}, photos: [], description: 'Synthetic PostgreSQL persistence regression.', scheduleFlexibility: 'asap', address: 'Synthetic address', status: OrderStatus.matching, phase: OrderPhase.offer, matchingExpiresAt: new Date(Date.now() + 3_600_000) } });
    created.orderId = order.id;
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
});
