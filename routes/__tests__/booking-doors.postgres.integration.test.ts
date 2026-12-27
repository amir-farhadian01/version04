// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import crypto from 'crypto';
import express from 'express';
import request from 'supertest';
import { BaseOrderStatus, OrderStatus } from '@prisma/client';
import prisma from '../../lib/db.js';
import ordersRoutes from '../orders.js';
import guestRoutes from '../guestCheckout.js';
import { customBundleOrdersRoutes } from '../customOrdersAndForms.js';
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

const suffix = `doors-${Date.now()}`;
const mail = (name: string) => `${name}-${suffix}@example.invalid`;
const app = express();
app.use(express.json());
app.use('/api/guest', guestRoutes);
app.use('/api/orders', customBundleOrdersRoutes);
app.use('/api/orders', ordersRoutes);

describePostgres('Booking doors (PostgreSQL, opt-in disposable target only)', () => {
  // These routes accept UUIDs only.
  const ids = { customer: crypto.randomUUID(), provider: crypto.randomUUID(), catalog: crypto.randomUUID(), pkg: crypto.randomUUID(), workspace: '' };
  const tokenFor = (userId: string, role: string) => `Bearer ${signAccessToken({ userId, role, email: mail(role) })}`;
  const verify = (kycStatus: string) => prisma.company.update({ where: { id: ids.workspace }, data: { kycStatus } });
  // Only this file's own rows: other files may use the same database at the same time.
  const counts = async () => [
    await prisma.user.count({ where: { email: { endsWith: `${suffix}@example.invalid` } } }),
    await prisma.order.count({ where: { serviceCatalogId: ids.catalog } }),
  ];
  const checkout = (name: string) => request(app).post('/api/guest/checkout').send({
    servicePackageId: ids.pkg, description: 'A synthetic request from a guest visitor.', contactName: 'Synthetic Guest',
    contactPhone: `+1${crypto.randomInt(1_000_000_000, 9_999_999_999)}`, contactEmail: mail(name), address: 'Synthetic address',
  });

  beforeAll(async () => {
    for (const role of ['customer', 'provider'] as const) {
      await prisma.user.create({ data: {
        id: ids[role], email: mail(role), normalizedEmail: mail(role), password: 'synthetic', role,
        isVerified: true, status: 'active', onboardingInterests: [],
      } });
    }
    ids.workspace = (await prisma.company.create({ data: {
      ownerId: ids.provider, name: `Workspace ${suffix}`, slug: suffix, kycStatus: 'verified', location: { lat: 43.7, lng: -79.4 },
    } })).id;
    await prisma.serviceCatalog.create({ data: { id: ids.catalog, name: suffix, category: 'test', slug: suffix } });
    await prisma.providerServicePackage.create({ data: {
      id: ids.pkg, providerId: ids.provider, workspaceId: ids.workspace, serviceCatalogId: ids.catalog, name: suffix, finalPrice: 100,
    } });
    await prisma.businessHours.createMany({ data: Array.from({ length: 7 }, (_, dayOfWeek) => ({
      workspaceId: ids.workspace, dayOfWeek, isOpen: true, openTime: '00:00', closeTime: '24:00',
    })) });
  });
  afterAll(async () => { await prisma.$disconnect(); });

  it('keeps each guest order behind its own token and leaves real accounts alone', async () => {
    const first = await checkout('guest');
    const second = await checkout('Guest');
    expect([first.status, second.status]).toEqual([201, 201]);
    expect(await prisma.order.count({ where: { customer: { normalizedEmail: mail('guest') } } })).toBe(2);

    const followed = await request(app).get(`/api/guest/orders/${second.body.data.guestToken}`);
    expect(followed.status).toBe(200);
    expect(followed.body.data.map((order: { id: string }) => order.id)).toEqual([second.body.data.order.id]);
    expect(Object.keys(followed.body.data[0]).sort()).toEqual(
      ['createdAt', 'description', 'id', 'matchedPackage', 'scheduledAt', 'status']);

    const together = await Promise.all([checkout('twins'), checkout('twins')]);
    expect(together.map((response) => response.status)).toEqual([201, 201]);
    expect(await prisma.user.count({ where: { normalizedEmail: mail('twins') } })).toBe(1);

    const before = await counts();
    expect((await checkout('customer')).status).toBe(409);
    await verify('rejected');
    expect((await checkout('someone-new')).status).toBe(409);
    await verify('verified');
    expect(await counts()).toEqual(before);
  });

  it('checks the business for a walk-in', async () => {
    const walkIn = () => request(app).post('/api/orders/walk-in').set('Authorization', tokenFor(ids.customer, 'customer')).send({
      providerId: ids.provider, serviceCatalogId: ids.catalog, packageId: ids.pkg,
      description: 'A synthetic walk-in at the front desk.', addressId: 'cmsyntheticaddress0000001',
    });
    await verify('rejected');
    const before = await counts();
    expect((await walkIn()).status).toBe(409);
    expect(await counts()).toEqual(before);
    await verify('verified');
    const booked = await walkIn();
    expect(booked.status).toBe(201);
    const { finalPrice, currency } = await prisma.providerServicePackage.findUniqueOrThrow({ where: { id: ids.pkg } });
    expect(await prisma.order.findFirst({ where: { customerId: ids.customer, matchedPackageId: ids.pkg }, orderBy: { createdAt: 'desc' } }))
      .toMatchObject({ agreedPrice: finalPrice, agreedCurrency: currency });
  });

  it('checks the business for a custom bundle, and the customer choice for its stages', async () => {
    const bundle = () => request(app).post('/api/orders/custom-bundle').set('Authorization', tokenFor(ids.customer, 'customer')).send({
      workspaceId: ids.workspace, serviceCatalogId: ids.catalog,
      items: [{ packageId: ids.pkg, title: 'Package', quantity: 1, unitPriceCents: 1 }],
    });
    await verify('rejected');
    expect((await bundle()).status).toBe(409);
    await verify('verified');
    const created = await bundle();
    expect(created.status).toBe(201);

    const move = async (orderId: string, baseStatus: BaseOrderStatus) => {
      const stage = await prisma.workspacePipelineStage.create({ data: {
        workspaceId: ids.workspace, name: `${baseStatus} ${crypto.randomUUID()}`, baseStatus,
      } });
      return request(app).patch(`/api/orders/${orderId}/pipeline-stage`)
        .set('Authorization', tokenFor(ids.provider, 'provider')).send({ stageId: stage.id });
    };
    const accept = (orderId: string) => move(orderId, BaseOrderStatus.Accepted);
    const accepted = await accept(created.body.data.id);
    expect(accepted.status).toBe(200);
    expect(accepted.body.data).toMatchObject({ status: OrderStatus.contracted, currentStage: { baseStatus: BaseOrderStatus.Accepted } });

    expect((await move(created.body.data.id, BaseOrderStatus.Cancelled)).body.code).toBe('CANCEL_WITH_REASON');
    expect((await request(app).post(`/api/orders/${created.body.data.id}/cancel`)
      .set('Authorization', tokenFor(ids.provider, 'provider')).send({ reason: 'No staff that day' })).status).toBe(200);
    expect((await move(created.body.data.id, BaseOrderStatus.Submitted)).status).toBe(409);
    expect((await accept(created.body.data.id)).status).toBe(409);

    const draft = await prisma.order.create({ data: {
      customerId: ids.customer, serviceCatalogId: ids.catalog, schemaSnapshot: {}, answers: {}, photos: [],
      description: 'An unsent draft that names a business.', scheduleFlexibility: 'asap', address: 'Synthetic address',
      status: OrderStatus.draft, matchedProviderId: ids.provider, matchedWorkspaceId: ids.workspace, matchedPackageId: ids.pkg,
    } });
    expect((await accept(draft.id)).status).toBe(409);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: draft.id } })).status).toBe(OrderStatus.draft);
  });
});
