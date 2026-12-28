// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import crypto from 'crypto';
import express from 'express';
import request from 'supertest';
import { BookingMode } from '@prisma/client';
import prisma from '../../lib/db.js';
import { signAccessToken } from '../../lib/jwt.js';
import { findOrderPlace } from '../../lib/orderPlace.js';
import adminWrittenRequestsRoutes from '../adminWrittenRequests.js';
import ordersRoutes from '../orders.js';
import serviceCatalogRoutes from '../serviceCatalog.js';
import workspacesRoutes from '../workspaces.js';
import writtenRequestsRoutes from '../writtenRequests.js';

vi.mock('../../lib/orderPlace.js', async (original) => ({ ...(await original<object>()), findOrderPlace: vi.fn() }));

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

const app = express();
app.use(express.json());
app.use('/api/orders', ordersRoutes);
app.use('/api/service-catalog', serviceCatalogRoutes);
app.use('/api/workspaces', workspacesRoutes);
app.use('/api/written-requests', writtenRequestsRoutes);
app.use('/api/admin/written-requests', adminWrittenRequestsRoutes);

describePostgres('A request in the words of the customer (PostgreSQL, opt-in disposable target only)', () => {
  const suffix = `written-${Date.now()}`;
  let customer = '';
  const customers: string[] = [];
  let admin = '';
  const near = { lat: 43.8771, lng: -79.4389 };
  const user = async (role: 'customer' | 'provider' | 'platform_admin' | 'support') => {
    const id = crypto.randomUUID();
    await prisma.user.create({ data: { id, email: `${id}@example.invalid`, normalizedEmail: `${id}@example.invalid`, password: 'synthetic', role, isVerified: true, status: 'active', onboardingInterests: [] } });
    return id;
  };
  const as = (userId: string, role: string, method: 'get' | 'post' | 'put', url: string, body?: object) =>
    request(app)[method](`/api${url}`).set('Authorization', `Bearer ${signAccessToken({ userId, role, email: `${userId}@example.invalid` })}`).send(body);
  const business = async (name: string, { mode = BookingMode.direct_booking, kycStatus = 'verified', location = near }: { mode?: BookingMode; kycStatus?: string; location?: object } = {}) => {
    const owner = await user('provider');
    const slug = `${suffix}-${crypto.randomUUID()}`;
    const catalog = await prisma.serviceCatalog.create({ data: { name: `${suffix} plumbing`, category: 'test', slug } });
    const workspace = await prisma.company.create({ data: { ownerId: owner, name: `${suffix} ${name}`, slug, kycStatus, location } });
    const pkg = await prisma.providerServicePackage.create({ data: { providerId: owner, workspaceId: workspace.id, serviceCatalogId: catalog.id, name: 'Tap repair', finalPrice: 90, bookingMode: mode, maxDailyBookings: 5 } });
    return { owner, catalog: catalog.id, workspace: workspace.id, pkg: pkg.id };
  };
  const body = (more: object = {}) => ({ text: `شیر آبم چکه می‌کند ${crypto.randomUUID()}`, job: 'plumber', photos: [], when: 'asap', address: '12 Synthetic Street, Richmond Hill, ON L4C 1A1', ...more });
  const send = async (more: object = {}) => (await as(customer, 'customer', 'post', '/written-requests', body(more)).expect(201)).body.data.id as string;
  const waiting = async () => (await as(admin, 'platform_admin', 'get', '/admin/written-requests').expect(200)).body.data as { id: string }[];
  const found = async (id: string, q = suffix) => (await as(admin, 'platform_admin', 'get', `/admin/written-requests/${id}/businesses?q=${encodeURIComponent(q)}`).expect(200)).body.data as { packageId: string }[];
  const connect = (id: string, packageId: string) =>
    as(admin, 'platform_admin', 'post', `/admin/written-requests/${id}/connect`, { packageId, text: 'شیر آب چکه می‌کند', area: 'Richmond Hill' });

  beforeAll(async () => { admin = await user('platform_admin'); });
  beforeEach(async () => { customer = await user('customer'); customers.push(customer); vi.mocked(findOrderPlace).mockResolvedValue(near); });
  afterAll(async () => {
    // The admin's list is short and starts with the oldest: do not fill it for the next run.
    await prisma.order.updateMany({ where: { customerId: { in: customers }, status: 'submitted' }, data: { status: 'cancelled' } });
    await prisma.$disconnect();
  });

  it('goes from one sentence to a confirmed booking, and shows the address only after that', async () => {
    const one = await business('Near');
    // City first and in Persian: no rule can tell the street from the city.
    const written = { text: 'شیر آبم چکه می‌کند، خیابان نمونه پلاک ۱۲', address: 'Richmond Hill, خیابان نمونه پلاک ۱۲, Ontario' };
    const id = await send(written);
    expect(await waiting()).toContainEqual(expect.objectContaining({ id, job: 'plumber', placeKnown: true, address: written.address, askedBefore: [] }));

    expect((await found(id)).map(({ packageId }) => packageId)).toContain(one.pkg);
    await connect(id, one.pkg).expect(200);
    expect((await waiting()).some((order) => order.id === id)).toBe(false);
    expect(await prisma.notification.count({ where: { userId: customer, link: `/orders/${id}` } })).toBe(1);
    expect(await prisma.notification.count({ where: { userId: one.owner, type: 'request' } })).toBe(1);

    const before = await as(one.owner, 'provider', 'get', `/orders/${id}`).expect(200);
    expect(before.body).toMatchObject({ description: 'شیر آب چکه می‌کند', address: 'Richmond Hill', locationLat: null });
    const seen = await Promise.all([`/orders/${id}`, '/orders/provider/me', `/workspaces/${one.workspace}/inbox`, `/workspaces/${one.workspace}/dashboard`]
      .map(async (url) => (await as(one.owner, 'provider', 'get', url)).body as object));
    expect(JSON.stringify(seen[2])).toContain(id);
    expect(JSON.stringify(seen)).not.toContain('خیابان');
    await as(customer, 'customer', 'post', `/orders/${id}/confirm-booking`, { packageId: one.pkg, price: 90, currency: 'CAD' }).expect(200);
    const after = await as(one.owner, 'provider', 'get', `/orders/${id}`).expect(200);
    expect(after.body).toMatchObject({ status: 'contracted', address: written.address, description: written.text });
    await connect(id, one.pkg).expect(409);
  });

  it('offers only verified businesses nearby with a fixed price', async () => {
    const good = await business('Good');
    const others = await Promise.all([
      business('Unverified', { kycStatus: 'pending' }), business('Quote', { mode: BookingMode.quote_first }),
      business('Far', { location: { lat: 45.42, lng: -75.69 } }), business('Nowhere', { location: {} }),
    ]);
    const id = await send();
    const ids = (await found(id)).map(({ packageId }) => packageId);
    expect(ids).toContain(good.pkg);
    for (const { pkg } of others) {
      expect(ids).not.toContain(pkg);
      expect((await connect(id, pkg).expect(409)).body.code).toBe('BUSINESS_NOT_AVAILABLE');
    }
    expect((await waiting()).some((order) => order.id === id)).toBe(true);
  });

  it.each(['customer', 'business'])('comes back to the admin when the %s says no, and no other business gets it by itself', async (who) => {
    const one = await business('Refused');
    const other = await business('Same service');
    await prisma.providerServicePackage.update({ where: { id: other.pkg }, data: { serviceCatalogId: one.catalog } });
    const id = await send();
    await connect(id, one.pkg).expect(200);
    if (who === 'customer') {
      await as(customer, 'customer', 'post', `/orders/${id}/refuse-match`, { packageId: one.pkg }).expect(200);
    } else {
      const { id: attempt } = await prisma.offerMatchAttempt.findFirstOrThrow({ where: { offerId: id } });
      await as(one.owner, 'provider', 'post', `/workspaces/${one.workspace}/inbox/${attempt}/decline`, { reason: 'No time this week' }).expect(200);
    }
    expect(await waiting()).toContainEqual(expect.objectContaining({ id, askedBefore: [expect.stringContaining('Refused')] }));
    const ids = (await found(id)).map(({ packageId }) => packageId);
    expect(ids).not.toContain(one.pkg);
    expect(ids).toContain(other.pkg);
  });

  it('is not connected after the time the customer chose', async () => {
    const one = await business('Late');
    const id = await send({ when: 'specific', scheduledAt: new Date(Date.now() + 3_600_000).toISOString() });
    await prisma.order.update({ where: { id }, data: { scheduledAt: new Date(Date.now() - 1000) } });
    expect((await connect(id, one.pkg).expect(409)).body.code).toBe('TIME_PASSED');
  });

  it('connects once when two admins press at the same moment', async () => {
    const [one, two] = [await business('One'), await business('Two')];
    const id = await send();
    const answers = await Promise.all([connect(id, one.pkg), connect(id, two.pkg)]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(await prisma.offerMatchAttempt.count({ where: { offerId: id } })).toBe(1);
  });

  it('takes two taps as one request, and stops at ten open ones', async () => {
    const same = body();
    const ids = await Promise.all([1, 2].map(async () => (await as(customer, 'customer', 'post', '/written-requests', same)).body.data.id));
    expect(ids[0]).toBe(ids[1]);
    expect((await as(customer, 'customer', 'post', '/written-requests', { ...same, when: 'this_week' }).expect(201)).body.data.id).not.toBe(ids[0]);
    for (let i = 0; i < 8; i += 1) await send();
    expect((await as(customer, 'customer', 'post', '/written-requests', body()).expect(409)).body.code).toBe('TOO_MANY_OPEN');
  });

  it('is saved when the address is unknown, and keeps its service out of the lists', async () => {
    vi.mocked(findOrderPlace).mockResolvedValue('not_found');
    const id = await send({ address: 'near the library' });
    expect(await waiting()).toContainEqual(expect.objectContaining({ id, placeKnown: false }));
    expect(JSON.stringify((await as(customer, 'customer', 'get', '/service-catalog').expect(200)).body)).not.toContain('Written request');
  });

  it('refuses what is no request, and people who are no admin', async () => {
    for (const bad of [{ text: 'a' }, { address: '' }, { photos: ['https://example.com/a.jpg'] }, { photos: ['/uploads/../secret'] }, { when: 'specific' }, { when: 'specific', scheduledAt: '2020-01-01T10:00:00Z' }]) {
      await as(customer, 'customer', 'post', '/written-requests', body(bad)).expect(400);
    }
    await request(app).post('/api/written-requests').send(body()).expect(401);
    await as(customer, 'customer', 'get', '/admin/written-requests').expect(403);
    await as(await user('support'), 'support', 'get', '/admin/written-requests').expect(403);
    // A customer cannot put an order of another kind, with links of their own, in the list of the admin.
    const { catalog } = await business('Any');
    const draft = await as(customer, 'customer', 'post', '/orders/draft', { serviceCatalogId: catalog, entryPoint: 'wizard' });
    await as(customer, 'customer', 'put', `/orders/draft/${draft.body.id}`, { customerPicks: { written: true }, schemaSnapshot: { written: true } }).expect(200);
    await prisma.order.update({ where: { id: draft.body.id }, data: { status: 'submitted' } });
    expect((await waiting()).some((order) => order.id === draft.body.id)).toBe(false);
  });
});
