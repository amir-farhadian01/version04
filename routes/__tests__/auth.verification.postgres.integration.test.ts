// @vitest-environment node
/**
 * Saving a profile must never verify an account, checked against a real PostgreSQL.
 * Opt-in only: RUN_POSTGRES_T2=1 and a DATABASE_URL on 127.0.0.1 whose database
 * name starts with "cycle" (a disposable target), mirroring the other T2 tests.
 */
import { afterAll, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { OrderPhase, OrderStatus } from '@prisma/client';
import prisma from '../../lib/db.js';
import { signAccessToken } from '../../lib/jwt.js';
import { findEligibleNegotiationPackagesForOffer } from '../../lib/matching/eligibility.js';
import authRoutes from '../auth.js';
import kycUserRoutes from '../kycUser.js';

vi.mock('../../lib/rateLimiter.js', () => ({ authLimiter: (_q: unknown, _s: unknown, next: () => void) => next() }));

const isolatedTarget = (() => {
  try {
    const target = new URL(process.env.DATABASE_URL ?? '');
    return target.hostname === '127.0.0.1' && target.pathname.slice(1).startsWith('cycle');
  } catch {
    return false;
  }
})();
const describePostgres = process.env.RUN_POSTGRES_T2 === '1' && isolatedTarget ? describe : describe.skip;

const suffix = `verify-${Date.now()}`;
const created = { userIds: [] as string[], companyIds: [] as string[], orderIds: [] as string[], catalogIds: [] as string[] };

const app = express()
  .use(express.json())
  .use('/api/auth', authRoutes)
  .use('/api/kyc/v2', kycUserRoutes);

async function makeUser(tag: string, role: 'customer' | 'provider', isVerified: boolean) {
  const email = `${tag}-${suffix}@example.invalid`;
  const user = await prisma.user.create({
    data: { email, normalizedEmail: email, role, status: 'active', isVerified, phone: `+1555${tag}${suffix}`, onboardingInterests: [] },
  });
  created.userIds.push(user.id);
  return user;
}

function bearer(userId: string, role: string) {
  return `Bearer ${signAccessToken({ userId, role, email: `${userId}@example.invalid` })}`;
}

function saveName(userId: string, role: string) {
  return request(app)
    .post('/api/auth/update-profile')
    .set('Authorization', bearer(userId, role))
    .send({ displayName: 'Sarah Johnson' });
}

async function isVerified(id: string) {
  return (await prisma.user.findUniqueOrThrow({ where: { id }, select: { isVerified: true } })).isVerified;
}

describePostgres('saving a profile and account verification (PostgreSQL, disposable target only)', () => {
  afterAll(async () => {
    if (created.orderIds.length) await prisma.order.deleteMany({ where: { id: { in: created.orderIds } } });
    if (created.companyIds.length) {
      await prisma.providerServicePackage.deleteMany({ where: { workspaceId: { in: created.companyIds } } });
      await prisma.company.deleteMany({ where: { id: { in: created.companyIds } } });
    }
    if (created.catalogIds.length) await prisma.serviceCatalog.deleteMany({ where: { id: { in: created.catalogIds } } });
    await prisma.user.deleteMany({ where: { id: { in: created.userIds } } });
    await prisma.$disconnect();
  });

  it('keeps an unconfirmed account unverified and out of identity checks', async () => {
    const user = await makeUser('new', 'customer', false);

    expect((await saveName(user.id, 'customer')).status).toBe(200);

    expect(await isVerified(user.id)).toBe(false);
    const level1 = await request(app).get('/api/kyc/v2/level1/me').set('Authorization', bearer(user.id, 'customer'));
    expect(level1.status).toBe(200);
    expect(level1.body).toMatchObject({ emailVerified: false, complete: false });
  });

  it('matches only the provider who was already verified, before and after both save a name', async () => {
    const customer = await makeUser('customer', 'customer', false);
    const verified = await makeUser('verified', 'provider', true);
    const unverified = await makeUser('unverified', 'provider', false);
    const catalog = await prisma.serviceCatalog.create({ data: { name: `Catalog ${suffix}`, category: 'test', slug: `catalog-${suffix}` } });
    created.catalogIds.push(catalog.id);
    for (const provider of [verified, unverified]) {
      const workspace = await prisma.company.create({
        data: { ownerId: provider.id, name: `Workspace ${provider.id}`, slug: `ws-${provider.id}`, kycStatus: 'verified', location: { lat: 43.7, lng: -79.4 } },
      });
      created.companyIds.push(workspace.id);
      await prisma.providerServicePackage.create({
        data: { providerId: provider.id, workspaceId: workspace.id, serviceCatalogId: catalog.id, name: 'Quote', finalPrice: 100, bookingMode: 'quote_first' },
      });
    }
    const order = await prisma.order.create({
      data: {
        customerId: customer.id, serviceCatalogId: catalog.id, schemaSnapshot: {}, answers: {}, photos: [],
        description: 'Synthetic verification regression.', scheduleFlexibility: 'asap', address: 'Synthetic address',
        locationLat: 43.7, locationLng: -79.4, status: OrderStatus.matching, phase: OrderPhase.offer,
      },
    });
    created.orderIds.push(order.id);
    const matchedProviders = async () =>
      (await findEligibleNegotiationPackagesForOffer(order.id, [], null, { propagateErrors: true })).map((row) => row.package.providerId);

    expect(await matchedProviders()).toEqual([verified.id]);

    expect((await saveName(verified.id, 'provider')).status).toBe(200);
    expect((await saveName(unverified.id, 'provider')).status).toBe(200);

    expect(await isVerified(verified.id)).toBe(true);
    expect(await matchedProviders()).toEqual([verified.id]);
  });
});
