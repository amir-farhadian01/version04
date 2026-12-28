// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import crypto from 'crypto';
import express from 'express';
import request from 'supertest';
import { BookingMode, ContractVersionStatus, MatchAttemptStatus, OrderStatus } from '@prisma/client';
import prisma from '../../lib/db.js';
import ordersRoutes from '../orders.js';
import orderContractsRoutes from '../orderContracts.js';
import orderPaymentsRoutes from '../orderPayments.js';
import quotesRoutes from '../quotes.js';
import usersRoutes from '../users.js';
import serviceCatalogRoutes from '../serviceCatalog.js';
import workspaceCrmRoutes from '../workspaceCrm.js';
import workspaceDashboardRoutes from '../workspaceDashboard.js';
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

const app = express();
app.use(express.json());
app.use('/api/orders/:orderId/contracts', orderContractsRoutes);
app.use('/api/orders/:orderId/payments', orderPaymentsRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/quotes', quotesRoutes);
app.use('/api/service-catalog', serviceCatalogRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/workspaces', workspaceCrmRoutes);
app.use('/api/workspaces', workspaceDashboardRoutes);
app.use('/api/workspaces', workspacesRoutes);

describePostgres('Contact details of the customer and contracts of the business (PostgreSQL, opt-in disposable target only)', () => {
  const suffix = crypto.randomUUID();
  const [customer, owner, client, nextOwner] = [0, 1, 2, 3].map(() => crypto.randomUUID()) as [string, string, string, string];
  const email = (id: string) => `${id}@example.invalid`;
  const street = '12 Hidden Lane';
  const phone = `416-555-${crypto.randomInt(1000, 9999)}`;
  const secrets = [street, 'M5V 2T6', phone, 'Lastname', '43.7123', email(customer), customer];
  let catalog = '';
  let workspace = '';
  let nextWorkspace = '';
  const packages: Record<string, string> = {};

  const as = (userId: string) => ({ Authorization: `Bearer ${signAccessToken({ userId, role: 'customer', email: email(userId) })}` });
  const get = (path: string, userId = owner) => request(app).get(`/api/${path}`).set(as(userId));
  const post = (path: string, userId: string, body: object = {}) => request(app).post(`/api/${path}`).set(as(userId)).send(body);
  const leaks = (body: unknown) => secrets.filter((secret) => JSON.stringify(body).includes(secret));

  const order = async (status: OrderStatus, attempt: MatchAttemptStatus) => {
    const matched = attempt === MatchAttemptStatus.matched;
    const { id } = await prisma.order.create({ data: {
      customerId: customer, serviceCatalogId: catalog, photos: [], scheduleFlexibility: 'asap', status,
      phase: status === OrderStatus.contracted ? 'job' : 'order',
      schemaSnapshot: { fields: [{ id: 'q1', type: 'text', label: 'Your phone' }, { id: 'q2', type: 'text', label: 'Car' }] },
      answers: { q1: phone, q2: 'Blue car' },
      description: `Please call ${phone} or come to ${street}.`,
      address: `${street}, Toronto, ON M5V 2T6`, locationLat: 43.7123, locationLng: -79.4123,
      ...(matched ? { matchedProviderId: owner, matchedWorkspaceId: workspace, matchedPackageId: packages[workspace]! } : {}),
      ...(status === OrderStatus.contracted ? { jobRecord: { create: { status: 'scheduled' } } } : {}),
    } });
    const { id: attemptId } = await prisma.offerMatchAttempt.create({ data: {
      offerId: id, packageId: packages[workspace]!, providerId: owner, workspaceId: workspace, status: attempt, score: 1,
      invitedAt: new Date(), expiresAt: new Date(Date.now() + 3_600_000),
    } });
    return { id, attemptId };
  };
  const sendContract = async (orderId: string, sentById: string, status: ContractVersionStatus = ContractVersionStatus.sent) => {
    const contract = await prisma.orderContract.upsert({ where: { orderId }, create: { orderId }, update: {} });
    const versionNumber = 1 + await prisma.contractVersion.count({ where: { contractId: contract.id } });
    return prisma.contractVersion.create({ data: {
      contractId: contract.id, versionNumber, status, title: 'Contract', sentById,
      sentAt: status === ContractVersionStatus.draft ? null : new Date(), termsMarkdown: 'Terms', policiesMarkdown: '',
      amount: 79, currency: 'CAD',
    } });
  };

  beforeAll(async () => {
    for (const id of [customer, owner, client, nextOwner]) {
      await prisma.user.create({ data: {
        id, email: email(id), normalizedEmail: email(id), password: 'synthetic', role: 'customer', isVerified: true, status: 'active',
        onboardingInterests: [], displayName: 'Business person',
        ...(id === customer ? { firstName: 'Firstname', lastName: 'Lastname', displayName: 'Firstname Lastname', phone: phone } : {}),
      } });
    }
    catalog = (await prisma.serviceCatalog.create({ data: { name: suffix, category: 'test', slug: suffix } })).id;
    const business = async (ownerId: string, name: string) => {
      const { id } = await prisma.company.create({ data: { ownerId, name, slug: `${name}-${suffix}`, kycStatus: 'verified' } });
      packages[id] = (await prisma.providerServicePackage.create({ data: {
        providerId: ownerId, workspaceId: id, serviceCatalogId: catalog, name: `Package ${name}`, finalPrice: 79, bookingMode: BookingMode.quote_first,
      } })).id;
      return id;
    };
    workspace = await business(owner, 'first');
    nextWorkspace = await business(nextOwner, 'next');
    await prisma.companyUser.create({ data: { companyId: workspace, userId: client, role: 'client' } });
  });
  afterAll(async () => { await prisma.$disconnect(); });

  const reads = (id: string, attemptId: string) => [
    `workspaces/${workspace}/inbox?status=invited,accepted,matched`,
    `workspaces/${workspace}/inbox/${attemptId}`,
    `orders/provider/me?phases=offer,order,job`,
    `orders/${id}/contracts/context`,
    `workspaces/${workspace}/dashboard/overview`,
    `workspaces/${workspace}/dashboard`,
    `workspaces/${workspace}/crm/customers`,
    `workspaces/${workspace}/crm/clients`,
  ];

  it.each([
    [OrderStatus.matching, MatchAttemptStatus.invited, 'invited'],
    [OrderStatus.matching, MatchAttemptStatus.accepted, 'accepted'],
    [OrderStatus.matched, MatchAttemptStatus.matched, null],
  ])('shows the area and the first name only while the order is %s and the attempt %s', async (status, attempt, invitationStatus) => {
    await prisma.order.deleteMany({ where: { customerId: customer } });
    const { id, attemptId } = await order(status, attempt);
    for (const path of reads(id, attemptId)) {
      const { status: code, body } = await get(path);
      expect([path, code]).toEqual([path, 200]);
      // The contract page keeps the id of the customer: it decides who may approve.
      expect([path, leaks(body).filter((secret) => !(path.endsWith('/context') && secret === customer))]).toEqual([path, []]);
    }
    // The score is made from the exact distance.
    const inbox = await get(`workspaces/${workspace}/inbox?status=invited,accepted,matched`);
    expect([inbox.body.items[0].score, (await get(`workspaces/${workspace}/inbox/${attemptId}`)).body.score]).toEqual([null, null]);
    const [item] = (await get('orders/provider/me?phases=offer,order,job')).body.items;
    expect(item).toMatchObject({ id, invitationStatus, address: 'Toronto, ON', answers: { q2: 'Blue car' }, customer: { displayName: 'Firstname' } });
    if (attempt === MatchAttemptStatus.matched) {
      const { status: code, body } = await get(`orders/${id}`);
      expect(code).toBe(200);
      expect(leaks(body)).toEqual([]);
    }
    expect((await get(`workspaces/${workspace}/crm/customers/${customer}`)).status).toBe(404);
  });

  it('shows everything after the choice, also after a cancellation', async () => {
    await prisma.order.deleteMany({ where: { customerId: customer } });
    const { id, attemptId } = await order(OrderStatus.contracted, MatchAttemptStatus.matched);
    const exact = async () => {
      const [item] = (await get('orders/provider/me?phases=offer,order,job,cancelled')).body.items;
      return [item?.address, item?.customer?.displayName, (await get(`orders/${id}`)).body.address];
    };
    const full = `${street}, Toronto, ON M5V 2T6`;
    expect(await exact()).toEqual([full, 'Firstname Lastname', full]);
    expect((await get(`workspaces/${workspace}/inbox/${attemptId}`)).body).toMatchObject({ score: 1, order: { address: full } });
    expect(JSON.stringify((await get(`workspaces/${workspace}/crm/customers`)).body)).toContain(phone);
    expect((await post(`orders/${id}/cancel`, customer, { reason: 'Changed my plans' })).status).toBe(200);
    expect((await get(`orders/${id}`)).body.address).toBe(full);
  });

  it('names the category of a service without its own questions', async () => {
    const category = await prisma.category.create({ data: { name: `Category ${suffix}` } });
    await prisma.serviceCatalog.update({ where: { id: catalog }, data: { categoryId: category.id } });
    const { body } = await get(`service-catalog/${catalog}/schema`, customer);
    expect(body).toMatchObject({ schema: null, breadcrumbs: [{ name: `Category ${suffix}` }] });
  });

  it('gives the customer the whole order, and the email of a user to nobody else', async () => {
    const { id } = await order(OrderStatus.matched, MatchAttemptStatus.matched);
    expect((await get(`orders/${id}`, customer)).body).toMatchObject({ address: `${street}, Toronto, ON M5V 2T6`, customerId: customer });
    expect((await get(`users/${customer}`)).body).not.toHaveProperty('email');
    expect((await get(`users/${customer}`, customer)).body.email).toBe(email(customer));
  });

  it('keeps contracts and orders away from a member with the client role', async () => {
    const { id } = await order(OrderStatus.contracted, MatchAttemptStatus.matched);
    await sendContract(id, owner);
    for (const path of [`orders/${id}`, `orders/${id}/contracts`, `orders/${id}/contracts/context`]) {
      expect([path, (await get(path, client)).status]).toEqual([path, 403]);
      expect([path, (await get(path, owner)).status]).toEqual([path, 200]);
    }
    expect((await get('orders/provider/me?phases=offer,order,job', client)).body.items).toEqual([]);
    expect((await post(`orders/${id}/contracts/draft-from-template`, client, {})).status).toBe(403);
  });

  it('closes the contract of a business that declines, so that it does not bind the next one', async () => {
    const { id, attemptId } = await order(OrderStatus.matched, MatchAttemptStatus.matched);
    await sendContract(id, owner);
    await sendContract(id, owner, ContractVersionStatus.draft);
    expect((await post(`workspaces/${workspace}/inbox/${attemptId}/decline`, owner, { reason: 'No staff that day' })).status).toBe(200);
    const versions = await prisma.contractVersion.findMany({ where: { contract: { orderId: id } } });
    expect(versions.map(({ status }) => status)).toEqual(['superseded', 'superseded']);

    await prisma.order.update({ where: { id }, data: {
      status: OrderStatus.contracted, matchedProviderId: nextOwner, matchedWorkspaceId: nextWorkspace, matchedPackageId: packages[nextWorkspace]!,
    } });
    expect((await post(`orders/${id}/start-job`, nextOwner)).status).toBe(200);
  });

  it('hides who answered a contract and contact details in the answer until the choice', async () => {
    const { id } = await order(OrderStatus.matched, MatchAttemptStatus.matched);
    const version = await sendContract(id, owner);
    const note = `Call me at ${phone} about ${street}`;
    expect((await post(`orders/${id}/contracts/${version.id}/reject`, customer, { note, requestEdit: true })).status).toBe(200);
    for (const path of [`orders/${id}/contracts`, `orders/${id}/contracts/${version.id}`]) {
      const { status, body } = await get(path);
      expect([path, status, leaks(body)]).toEqual([path, 200, []]);
      expect(JSON.stringify(body)).toContain('Call me at •••');
      expect(JSON.stringify((await get(path, customer)).body)).toContain(note);
    }
  });

  it('does not show it after an administrator gave the order to another business either', async () => {
    const { id } = await order(OrderStatus.matched, MatchAttemptStatus.matched);
    await sendContract(id, owner);
    await prisma.quote.create({ data: {
      orderId: id, workspaceId: workspace, createdById: owner, title: 'Quote', lineItems: [], subtotal: 100, tax: 0, total: 100, status: 'SENT',
    } });
    await prisma.auditLog.create({ data: { action: 'ORDER_MATCH_OVERRIDE', resourceType: 'order', resourceId: id } });
    await prisma.order.update({ where: { id }, data: {
      status: OrderStatus.contracted, matchedProviderId: nextOwner, matchedWorkspaceId: nextWorkspace, matchedPackageId: packages[nextWorkspace]!,
    } });
    expect((await get(`orders/${id}/contracts`, nextOwner)).body).toMatchObject({ versions: [], events: [] });
    expect((await get(`quotes/order/${id}`, nextOwner)).body).toEqual({ data: [] });
    expect((await post(`orders/${id}/start-job`, nextOwner)).status).toBe(200);
  });

  it('does not show the next business what the earlier one wrote', async () => {
    const { id, attemptId } = await order(OrderStatus.matched, MatchAttemptStatus.matched);
    const earlier = await sendContract(id, owner);
    expect((await post(`workspaces/${workspace}/inbox/${attemptId}/decline`, owner, { reason: 'No staff that day' })).status).toBe(200);
    await prisma.order.update({ where: { id }, data: {
      status: OrderStatus.matched, matchedProviderId: nextOwner, matchedWorkspaceId: nextWorkspace, matchedPackageId: packages[nextWorkspace]!,
    } });
    const own = await sendContract(id, nextOwner);
    const { body } = await get(`orders/${id}/contracts`, nextOwner);
    expect(body.versions.map((version: { id: string }) => version.id)).toEqual([own.id]);
    expect((await get(`orders/${id}/contracts/${earlier.id}`, nextOwner)).status).toBe(404);
  });

  it('writes a contract before the choice without the address, and says where it is', async () => {
    const { id } = await order(OrderStatus.matched, MatchAttemptStatus.matched);
    const templateId = (await get(`orders/${id}/contracts/templates`)).body.templates[0].id;
    const { status, body } = await post(`orders/${id}/contracts/draft-from-template`, owner, { templateId });
    expect([status, leaks(body)]).toEqual([201, []]);
    expect(JSON.stringify(body)).toContain('The exact address is the one in the order.');
  });

  it('gives a quote to the business without the id of the customer, and not to a client', async () => {
    const { id } = await order(OrderStatus.matched, MatchAttemptStatus.matched);
    const quote = await prisma.quote.create({ data: {
      orderId: id, workspaceId: workspace, createdById: owner, title: 'Quote', lineItems: [], subtotal: 100, tax: 0, total: 100, status: 'SENT',
    } });
    const { status, body } = await get(`quotes/${quote.id}`);
    expect([status, leaks(body)]).toEqual([200, []]);
    expect((await get(`quotes/${quote.id}`, customer)).body.data.order.customerId).toBe(customer);
    expect((await get(`quotes/${quote.id}`, client)).status).toBe(403);
    expect((await get(`orders/${id}/payments/status`, client)).status).toBe(403);
  });

  it('still waits for the approval of a contract that the next business sent', async () => {
    const { id, attemptId } = await order(OrderStatus.matched, MatchAttemptStatus.matched);
    expect((await post(`workspaces/${workspace}/inbox/${attemptId}/decline`, owner, { reason: 'No staff that day' })).status).toBe(200);
    await prisma.order.update({ where: { id }, data: {
      status: OrderStatus.contracted, matchedProviderId: nextOwner, matchedWorkspaceId: nextWorkspace, matchedPackageId: packages[nextWorkspace]!,
    } });
    await sendContract(id, nextOwner);
    expect((await post(`orders/${id}/start-job`, nextOwner)).body.code).toBe('CONTRACT_NOT_APPROVED');
  });

  it('shows a contract to the customer once it was sent, and tells the other side about each step', async () => {
    const { id } = await order(OrderStatus.contracted, MatchAttemptStatus.matched);
    const draft = await post(`orders/${id}/contracts/draft`, owner, { title: 'Agreement', termsMarkdown: 'Only a draft', amount: 5000 });
    expect(draft.body.version.amount).toBe(79);
    const versionId = draft.body.version.id as string;
    expect((await get(`orders/${id}/contracts`, customer)).body.versions).toEqual([]);
    expect((await get(`orders/${id}/contracts/${versionId}`, customer)).status).toBe(404);
    expect((await get(`orders/${id}/contracts`, owner)).body.versions).toHaveLength(1);

    const notices = (userId: string) => prisma.notification.findMany({
      where: { userId, link: `/orders/${id}?tab=contract` }, orderBy: { createdAt: 'asc' }, select: { type: true },
    });
    expect((await post(`orders/${id}/contracts/${versionId}/send`, owner)).status).toBe(200);
    expect((await get(`orders/${id}/contracts`, customer)).body.versions).toHaveLength(1);
    expect(await notices(customer)).toEqual([{ type: 'contract_sent' }]);
    expect((await post(`orders/${id}/contracts/${versionId}/reject`, customer, { note: 'x'.repeat(2001) })).status).toBe(400);
    expect((await post(`orders/${id}/contracts/${versionId}/reject`, customer, { note: 'Too short' })).status).toBe(200);
    const second = (await post(`orders/${id}/contracts/draft`, owner, { title: 'Agreement', termsMarkdown: 'Better' })).body.version.id;
    expect((await post(`orders/${id}/contracts/${second}/send`, owner)).status).toBe(200);
    expect((await post(`orders/${id}/contracts/${second}/approve`, customer)).status).toBe(200);
    expect(await notices(owner)).toEqual([{ type: 'contract_rejected' }, { type: 'contract_approved' }]);
    expect(await notices(client)).toEqual([]);
    expect((await post(`orders/${id}/start-job`, owner)).status).toBe(200);
  });

  it('leaves no open contract behind when the order is cancelled at the same moment', async () => {
    for (let round = 0; round < 6; round++) {
      const { id } = await order(OrderStatus.contracted, MatchAttemptStatus.matched);
      const version = await sendContract(id, owner, ContractVersionStatus.draft);
      const [sent, cancelled] = await Promise.all([
        post(`orders/${id}/contracts/${version.id}/send`, owner), post(`orders/${id}/cancel`, customer, { reason: 'Changed my plans' }),
      ]);
      // 400: the cancellation was saved before the sending started.
      expect([200, 400, 409]).toContain(sent.status);
      if (cancelled.status === 200) {
        const { status } = await prisma.contractVersion.findUniqueOrThrow({ where: { id: version.id } });
        expect(status).toBe('superseded');
      }
    }
  });

  it('never shows the customer a draft that was replaced before it was sent', async () => {
    const { id } = await order(OrderStatus.contracted, MatchAttemptStatus.matched);
    const { body } = await post(`orders/${id}/contracts/draft`, owner, { title: 'Agreement', termsMarkdown: 'Only a draft' });
    expect((await post(`orders/${id}/contracts/${body.version.id}/supersede`, owner)).status).toBe(200);
    expect((await get(`orders/${id}/contracts`, customer)).body).toMatchObject({ versions: [], events: [] });
    expect((await get(`orders/${id}/contracts/${body.version.id}`, customer)).status).toBe(404);
  });

  it('hides an unsent draft that is the current version, and keeps a refused contract without a time of sending', async () => {
    const { id } = await order(OrderStatus.contracted, MatchAttemptStatus.matched);
    const draft = await sendContract(id, owner, ContractVersionStatus.draft);
    await prisma.orderContract.update({ where: { orderId: id }, data: { currentVersionId: draft.id } });
    const { contract } = (await get(`orders/${id}/contracts`, customer)).body;
    expect(contract).toMatchObject({ currentVersion: null, currentVersionId: null });
    await prisma.contractVersion.update({ where: { id: draft.id }, data: { status: ContractVersionStatus.rejected } });
    expect((await get(`orders/${id}/contracts`, customer)).body.versions).toHaveLength(1);
  });

  it('keeps the contracts of the business before away from the next one', async () => {
    const { id } = await order(OrderStatus.contracted, MatchAttemptStatus.matched);
    const sent = await sendContract(id, owner);
    const draft = await sendContract(id, owner, ContractVersionStatus.draft);
    // An admin gives the order to another business.
    await prisma.auditLog.create({ data: { actorId: owner, resourceType: 'order', resourceId: id, action: 'ORDER_MATCH_OVERRIDE' } });
    await prisma.order.update({ where: { id }, data: { matchedProviderId: nextOwner, matchedWorkspaceId: nextWorkspace, matchedPackageId: packages[nextWorkspace]! } });
    for (const path of [`${sent.id}/supersede`, `${draft.id}/supersede`, `${draft.id}/send`]) {
      expect([path, (await post(`orders/${id}/contracts/${path}`, nextOwner)).status]).toEqual([path, 404]);
    }
    const own = await post(`orders/${id}/contracts/draft`, nextOwner, { title: 'Agreement', termsMarkdown: 'New' });
    expect([own.status, own.body.version.id === draft.id]).toEqual([201, false]);
    expect((await get(`orders/${id}/contracts`, nextOwner)).body.versions).toHaveLength(1);
  });

  it('keeps one answer when the customer approves while the business withdraws the contract', async () => {
    for (let round = 0; round < 5; round += 1) {
      const { id } = await order(OrderStatus.contracted, MatchAttemptStatus.matched);
      const version = await sendContract(id, owner);
      const codes = await Promise.all([
        post(`orders/${id}/contracts/${version.id}/approve`, customer), post(`orders/${id}/contracts/${version.id}/supersede`, owner),
      ]);
      expect(codes.filter(({ status }) => status === 200)).toHaveLength(1);
    }
  });

  it('does not let a client of the business change a package', async () => {
    const put = (userId: string) => request(app).put(`/api/workspaces/${workspace}/service-packages/${packages[workspace]}`).set(as(userId)).send({ finalPrice: 79 });
    expect((await put(client)).status).toBe(403);
    expect((await put(owner)).status).toBe(200);
  });

  it('refuses a text without an end', async () => {
    const { id } = await order(OrderStatus.contracted, MatchAttemptStatus.matched);
    expect((await post(`orders/${id}/contracts/draft`, owner, { title: 'Agreement', termsMarkdown: 'x'.repeat(20_001) })).status).toBe(400);
  });

  it('gives a booking that a contract confirmed a job, like every other booking', async () => {
    const { id } = await order(OrderStatus.matched, MatchAttemptStatus.matched);
    const version = await sendContract(id, owner);
    expect((await post(`orders/${id}/contracts/${version.id}/approve`, customer)).status).toBe(200);
    expect(await prisma.jobRecord.findUnique({ where: { orderId: id } })).toMatchObject({ status: 'scheduled' });
    expect((await post(`orders/${id}/cancel`, customer, { reason: 'Changed my plans' })).status).toBe(200);
    expect((await get(`orders/${id}`)).body.address).toContain(street);
  });
});
