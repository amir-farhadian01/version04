// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import crypto from 'crypto';
import fs from 'node:fs';
import express from 'express';
import request from 'supertest';
import prisma from '../../lib/db.js';
import { signAccessToken } from '../../lib/jwt.js';
import { tellBusinessesOfRequest } from '../../lib/requestNotices.js';
import { buildDefaultBusinessKycFormV1 } from '../../prisma/seed-kyc.js';
import adminKycRoutes from '../adminKyc.js';
import companyRoutes from '../companies.js';
import contractsRoutes from '../contracts.js';
import kycBusinessRoutes from '../kycBusiness.js';
import kycDocumentsRoutes from '../kycDocuments.js';
import kycUserRoutes from '../kycUser.js';
import notificationsRoutes from '../notifications.js';
import ordersRoutes from '../orders.js';
import productsRoutes from '../products.js';
import staffRoutes from '../staff.js';
import workspacesRoutes from '../workspaces.js';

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
app.use('/api/companies', companyRoutes);
app.use('/api/workspaces', workspacesRoutes);
app.use('/api/contracts', contractsRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/kyc/v2/documents', kycDocumentsRoutes);
app.use('/api/kyc/v2', kycUserRoutes);
app.use('/api/kyc/business', kycBusinessRoutes);
app.use('/api/admin/kyc', adminKycRoutes);

/** Every step of the business and of the customer goes through the routes the screens use. */
describePostgres('A new business, from sign-up to its first booking (PostgreSQL, opt-in disposable target only)', () => {
  const suffix = `signup-${Date.now()}`;
  const people = {} as Record<'owner' | 'customer' | 'admin' | 'stranger', { id: string; token: string }>;
  let catalog = '';
  let form = '';
  let business = '';
  const as = (who: keyof typeof people, method: 'get' | 'post' | 'put' | 'delete', url: string, body?: object) =>
    request(app)[method](`/api${url}`).set('Authorization', `Bearer ${people[who].token}`).send(body);
  const upload = async () => (await request(app).post('/api/kyc/v2/documents').set('Authorization', `Bearer ${people.owner.token}`)
    .attach('file', Buffer.from('synthetic'), { filename: 'synthetic.png', contentType: 'image/png' })).body.reference as string;
  const place = { lat: 43.6545, lng: -79.4673 };

  const businessDocuments = async (companyId: string) => ({
    companyId,
    answers: {
      businessCategory: 'other', entityType: 'sole_proprietorship', jurisdiction: 'ON', businessNumber: '123456789',
      businessAddress: '1 Synthetic Street, Toronto', businessPhone: '+14165550100', insuranceStatus: 'uninsured',
    },
    uploads: await Promise.all(['businessRegistrationDocument', 'ownerIdentityDocument'].map(async (fieldId) => (
      { fieldId, url: await upload(), fileName: 'synthetic.png', mimeType: 'image/png', sizeBytes: 9 }))),
  });
  const latest = async (companyId: string) => (await as('owner', 'get', '/kyc/business/status')).body.companies
    .find((company: { companyId: string }) => company.companyId === companyId);

  async function ask() {
    const draft = await as('customer', 'post', '/orders/draft', { serviceCatalogId: catalog, entryPoint: 'explorer' });
    return as('customer', 'post', `/orders/draft/${draft.body.id}/submit`, {
      description: 'Please clean a two bedroom apartment.', address: '5 Synthetic Avenue, Toronto', scheduleFlexibility: 'asap',
      locationLat: 43.66, locationLng: -79.46,
    });
  }

  beforeAll(async () => {
    for (const [who, role] of [['owner', 'customer'], ['customer', 'customer'], ['stranger', 'customer'], ['admin', 'platform_admin']] as const) {
      const id = crypto.randomUUID();
      const email = `${id}@example.invalid`;
      await prisma.user.create({ data: {
        id, email, normalizedEmail: email, password: 'synthetic', role, isVerified: true, status: 'active', phone: `+1${crypto.randomInt(1e9, 1e10 - 1)}`, onboardingInterests: [],
      } });
      people[who] = { id, token: signAccessToken({ userId: id, role, email }) };
    }
    catalog = (await prisma.serviceCatalog.create({ data: { name: suffix, category: 'test', slug: suffix } })).id;
    // The questions of the platform for a business: seeded once for every installation.
    if (!await prisma.businessKycFormSchema.findFirst({ where: { isActive: true } })) {
      const { _max } = await prisma.businessKycFormSchema.aggregate({ _max: { version: true } });
      form = (await prisma.businessKycFormSchema.create({ data: {
        version: (_max.version ?? 0) + 1, isActive: true, schema: buildDefaultBusinessKycFormV1() as object,
      } })).id;
    }
  });
  afterAll(async () => {
    const documents = await prisma.$queryRaw<Array<{ storagePath: string }>>`SELECT "storagePath" FROM "KycDocument" WHERE "ownerId" = ${people.owner.id}`;
    for (const { storagePath } of documents) fs.rmSync(storagePath, { force: true });
    if (form) await prisma.businessKycFormSchema.delete({ where: { id: form } });
    await prisma.$disconnect();
  });

  it('is found by a customer nearby once it is checked, and not before', async () => {
    const created = await as('owner', 'post', '/companies', { name: `Business ${suffix}`, type: 'solo', phone: null, about: null, location: place });
    expect(created.status).toBeLessThan(300);
    const id = created.body.id as string;
    business = id;
    expect((await as('owner', 'get', '/workspaces/me')).body).toMatchObject([{ id, isOwner: true }]);

    // The web sends `inherit_from_catalog` for a service whose way of booking is open.
    const pkg = await as('owner', 'post', `/workspaces/${id}/service-packages`, {
      serviceCatalogId: catalog, name: 'Two bedroom cleaning', finalPrice: 140, bookingMode: 'inherit_from_catalog',
    });
    expect(pkg.status).toBe(201);
    expect(pkg.body.bookingMode).toBe('direct_booking');
    const edited = await as('owner', 'put', `/workspaces/${id}/service-packages/${pkg.body.id}`, { finalPrice: 150, bookingMode: 'inherit_from_catalog' });
    expect(edited.body).toMatchObject({ finalPrice: 150, bookingMode: 'direct_booking' });

    const early = await ask();
    expect(early.status).toBe(200);
    expect(await prisma.order.findUniqueOrThrow({ where: { id: early.body.id ?? early.body.order?.id } })).toMatchObject({ matchedWorkspaceId: null });

    expect((await as('owner', 'post', '/kyc/v2/level2/submit', {
      declaredLegalName: 'Synthetic Owner', idDocumentType: 'passport', idFrontUrl: await upload(), idBackUrl: null, selfieUrl: await upload(),
      address: { line1: '1 Synthetic Street', city: 'Toronto', province: 'ON', postalCode: 'M6P 1A1', country: 'CA' },
    })).body).toMatchObject({ status: 'pending' });
    const identity = await as('owner', 'get', '/kyc/v2/level2/me');
    expect((await as('admin', 'post', `/admin/kyc/personal/${identity.body.submission.id}/review`, { action: 'approve' })).status).toBe(200);

    // Sent back once, then sent again: the page has to use the other route for that.
    expect((await as('owner', 'post', '/kyc/v2/business/submit', await businessDocuments(id))).status).toBe(201);
    const first = (await latest(id)).submission.id;
    await as('admin', 'post', `/admin/kyc/business/${first}/review`, { action: 'request_resubmit', note: 'The document cannot be read.' });
    expect((await latest(id)).submission).toMatchObject({ status: 'resubmit_requested', reviewNote: 'The document cannot be read.' });
    expect((await as('owner', 'post', '/kyc/v2/business/resubmit', await businessDocuments(id))).status).toBe(201);
    const second = (await latest(id)).submission.id;
    for (const part of ['registration', 'insurance']) {
      expect((await as('admin', 'post', `/admin/kyc/business/${second}/components/${part}/review`, { action: 'approve' })).status).toBe(200);
    }
    expect((await as('admin', 'post', `/admin/kyc/business/${second}/review`, { action: 'approve' })).status).toBe(200);
    expect(await latest(id)).toMatchObject({ kycStatus: 'verified', submission: { status: 'approved' } });

    const asked = await ask();
    expect(asked.status).toBe(200);
    expect(await prisma.order.findUniqueOrThrow({ where: { id: asked.body.id ?? asked.body.order?.id } }))
      .toMatchObject({ matchedWorkspaceId: id, matchedProviderId: people.owner.id, matchedPackageId: pkg.body.id });

    // The business hears of it once, also when the search ends twice.
    const link = `/business/${id}/messages?order=${asked.body.id ?? asked.body.order?.id}`;
    const requests = async () => (await as('owner', 'get', '/notifications')).body.filter((notice: { link: string }) => notice.link === link);
    expect(await requests()).toMatchObject([{ title: 'New request', read: false }]);
    await Promise.all([1, 2].map(() => tellBusinessesOfRequest(asked.body.id ?? asked.body.order?.id)));
    expect(await requests()).toHaveLength(1);
    expect((await as('owner', 'get', '/notifications/unread-count')).body.count).toBeGreaterThan(0);
    await as('owner', 'put', '/notifications/read-all');
    expect((await as('owner', 'get', '/notifications/unread-count')).body).toEqual({ count: 0 });

    // The match still waits for the customer: no phone yet, and the distance is not the exact one.
    expect((await as('customer', 'get', `/orders/${asked.body.id ?? asked.body.order?.id}/status`)).body.data.provider).toMatchObject({ id: people.owner.id, phone: null });
    const draft = await as('customer', 'post', '/orders/draft', { serviceCatalogId: catalog, entryPoint: 'explorer', prefill: { locationLat: 43.65, locationLng: -79.47 } });
    const [offer] = (await as('customer', 'get', `/orders/${draft.body.id}/matched-providers`)).body.providers;
    expect(offer).toMatchObject({ providerId: people.owner.id, distanceKm: 0 });
    const invited = await prisma.order.create({ data: {
      customerId: people.customer.id, serviceCatalogId: catalog, schemaSnapshot: {}, answers: {}, photos: [], description: 'A synthetic request.',
      scheduleFlexibility: 'asap', address: 'Synthetic', locationLat: 43.65, locationLng: -79.47, status: 'matching',
      matchAttempts: { create: { packageId: pkg.body.id, providerId: people.owner.id, workspaceId: id, status: 'accepted', score: 1, distanceKm: 0.555, expiresAt: new Date(Date.now() + 60_000) } },
    } });
    const [candidate] = (await as('customer', 'get', `/orders/${invited.id}/candidates`)).body.candidates;
    expect(candidate).toMatchObject({ distanceKm: 0 });
    expect(candidate).not.toHaveProperty('score');
  });

  it('shows no contact details of a person who was only added, and nothing of the business to a client', async () => {
    const { id: stranger } = people.stranger;
    expect((await as('owner', 'post', `/staff/${business}/invite`, { userId: stranger, role: 'client' })).status).toBe(201);
    const { email, phone } = await prisma.user.findUniqueOrThrow({ where: { id: stranger } });
    for (const url of [`/staff/${business}`, `/workspaces/${business}/members`]) {
      const answer = await as('owner', 'get', url);
      expect(answer.status).toBe(200);
      expect(answer.text).toContain(stranger);
      expect(answer.text).not.toContain(email);
      expect(answer.text).not.toContain(phone);
    }
    for (const url of ['', '/members', '/service-packages', '/products']) {
      expect([url, (await as('stranger', 'get', `/workspaces/${business}${url}`)).status]).toEqual([url, 403]);
    }
    expect((await as('stranger', 'get', '/products')).status).toBe(403);
    expect((await as('owner', 'delete', `/staff/${business}/${stranger}`)).status).toBe(200);
    expect(await prisma.user.findUniqueOrThrow({ where: { id: stranger } })).toMatchObject({ companyId: null });
  });

  it('confirms only the address the link was sent to, and accepts the same link twice', async () => {
    const { id } = people.stranger;
    const { email, isVerified } = await prisma.user.update({ where: { id }, data: { isVerified: false } });
    const sha = (text: string) => crypto.createHash('sha256').update(text).digest('hex');
    const linkSentTo = (address: string, token: string) => prisma.$executeRaw`
      INSERT INTO "KycVerificationChallenge" ("id", "userId", "channel", "tokenHash", "destinationHash", "expiresAt", "createdAt")
      VALUES (${crypto.randomUUID()}, ${id}, 'email', ${sha(token)}, ${sha(address)}, ${new Date(Date.now() + 60_000)}, ${new Date()})`;
    const confirm = async (token: string) => (await as('stranger', 'post', '/kyc/v2/level1/verify-email/confirm', { token })).status;
    const verified = async () => (await prisma.user.findUniqueOrThrow({ where: { id } })).isVerified;
    expect(isVerified).toBe(false);
    await linkSentTo('earlier@example.invalid', 'first');
    expect([await confirm('first'), await verified()]).toEqual([400, false]);
    await linkSentTo(email!.toLowerCase(), 'second');
    expect([await confirm('second'), await verified(), await confirm('second')]).toEqual([200, true, 200]);
  });

  it('keeps a contract between its two people', async () => {
    const parties = { customerId: people.customer.id, providerId: people.owner.id, amount: 10 };
    expect((await as('stranger', 'post', '/contracts', { ...parties, providerId: people.stranger.id })).status).toBe(403);
    const made = await as('admin', 'post', '/contracts', parties);
    expect(made.status).toBe(201);
    expect((await as('customer', 'get', `/contracts/${made.body.id}`)).status).toBe(200);
    expect((await as('stranger', 'get', `/contracts/${made.body.id}`)).status).toBe(404);
    expect((await as('stranger', 'put', `/contracts/${made.body.id}/status`, { status: 'in_progress' })).status).toBe(404);
    expect((await as('customer', 'put', `/contracts/${made.body.id}/status`, { status: 'confirmed' })).status).toBe(403);
  });
});
