// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import crypto from 'crypto';
import express from 'express';
import request from 'supertest';
import { assertProviderHasRoom, ProviderCapacityExceededError } from '../../lib/bookingCapacity.js';
import prisma from '../../lib/db.js';
import { signAccessToken } from '../../lib/jwt.js';
import businessPanelRoutes from '../businessPanel.js';
import invoiceRoutes from '../invoices.js';
import workspaceCrmRoutes from '../workspaceCrm.js';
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
// The same order as in server.ts.
app.use('/api/workspaces', workspacesRoutes);
app.use('/api/workspace', workspaceCrmRoutes);
app.use('/api/workspace', businessPanelRoutes);
app.use('/api/workspace', invoiceRoutes);

describePostgres('The simple business panel (PostgreSQL, opt-in disposable target only)', () => {
  const suffix = `panel-${Date.now()}`;
  type Who = 'owner' | 'other' | 'client' | 'buyer' | 'staff';
  const people = {} as Record<Who, { id: string; token: string }>;
  const business = {} as Record<'owner' | 'other', string>;
  let catalog = '';
  const as = (who: Who, method: 'get' | 'post' | 'put' | 'delete', path: string, body?: object, of: 'owner' | 'other' = 'owner') =>
    request(app)[method](`/api/workspace/${business[of]}${path}`).set('Authorization', `Bearer ${people[who].token}`).send(body);
  const add = async (who: 'owner' | 'other', name: string, fields = {}) => (await as(who, 'post', '/panel/customers', { name, ...fields }, who).expect(201)).body.data.id as string;
  const at = (hours: number) => new Date(Date.UTC(2031, 4, 5, hours)).toISOString();
  const order = (scheduledAt: string, status: 'contracted' | 'matched' = 'contracted') => prisma.order.create({ data: {
    customerId: people.buyer.id, serviceCatalogId: catalog, schemaSnapshot: {}, answers: {}, photos: [], description: 'Synthetic', address: '5 Synthetic Avenue, Toronto',
    scheduleFlexibility: 'specific', scheduledAt: new Date(scheduledAt), status, phase: 'job', matchedWorkspaceId: business.owner, matchedProviderId: people.owner.id,
  } });

  beforeAll(async () => {
    for (const who of ['owner', 'other', 'client', 'buyer', 'staff'] as const) {
      const id = crypto.randomUUID();
      const email = `${id}@example.invalid`;
      await prisma.user.create({ data: { id, email, normalizedEmail: email, password: 'synthetic', firstName: who, displayName: `${who} ${suffix}`, role: 'customer', isVerified: true, status: 'active', onboardingInterests: [] } });
      people[who] = { id, token: signAccessToken({ userId: id, role: 'customer', email }) };
    }
    for (const who of ['owner', 'other'] as const) business[who] = (await prisma.company.create({ data: { ownerId: people[who].id, name: `${who} ${suffix}` } })).id;
    await prisma.companyUser.create({ data: { companyId: business.owner, userId: people.client.id, role: 'client' } });
    await prisma.companyUser.create({ data: { companyId: business.owner, userId: people.staff.id, role: 'staff' } });
    catalog = (await prisma.serviceCatalog.create({ data: { name: suffix, category: 'test', slug: suffix } })).id;
  });

  afterAll(async () => {
    const ids = Object.values(people).map(({ id }) => id);
    const companies = Object.values(business);
    await prisma.invoice.deleteMany({ where: { workspaceId: { in: companies } } });
    await prisma.staffSlotBlock.deleteMany({ where: { workspaceId: { in: companies } } });
    await prisma.order.deleteMany({ where: { serviceCatalogId: catalog } });
    await prisma.providerServicePackage.deleteMany({ where: { workspaceId: { in: companies } } });
    await prisma.company.deleteMany({ where: { id: { in: companies } } });
    await prisma.serviceCatalog.deleteMany({ where: { id: catalog } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  });

  it('keeps the customers of a business to that business', async () => {
    const id = await add('owner', 'مریم ' + suffix, { phone: '416 555 0142', email: '', address: '1 Synthetic Street' });
    const theirs = await add('other', `Their customer ${suffix}`);
    const own = await as('owner', 'get', '/panel/customers');
    expect(own.body.data.customers).toEqual([expect.objectContaining({ id, from: 'own', phone: '416 555 0142', email: null })]);
    expect((await as('owner', 'get', '/panel/customers?search=0142')).body.data.total).toBe(1);

    for (const who of ['other', 'client', 'buyer'] as const) {
      await as(who, 'get', '/panel').expect(403);
      await as(who, 'get', '/panel/customers').expect(403);
      await as(who, 'post', '/panel/customers', { name: 'x' }).expect(403);
      await as(who, 'delete', `/panel/customers/${id}`).expect(403);
    }
    // The id of another business's customer opens nothing in your own business.
    await as('owner', 'put', `/panel/customers/${theirs}`, { name: 'mine' }).expect(404);
    await as('owner', 'delete', `/panel/customers/${theirs}`).expect(404);
    await as('owner', 'post', '/panel/appointments', { customerId: theirs, job: 'x', startAt: at(1), minutes: 60 }).expect(404);
    await as('owner', 'post', '/invoices', { workspaceCustomerId: theirs, lineItems: [{ description: 'x', quantity: 1, unitPrice: 100 }] }).expect(404);
    expect(await prisma.workspaceCustomer.findUnique({ where: { id: theirs } })).toMatchObject({ name: `Their customer ${suffix}`, archivedAt: null });

    await request(app).get(`/api/workspace/${business.owner}/panel/customers`).expect(401);
    // Removed without an invoice: nothing about the person stays, nor a coming appointment.
    await as('owner', 'post', '/panel/appointments', { customerId: id, job: 'x', startAt: at(5), minutes: 30 }).expect(201);
    await as('staff', 'delete', `/panel/customers/${id}`).expect(403);
    expect((await as('staff', 'get', '/panel/customers')).body.data.canRemove).toBe(false);
    await as('owner', 'delete', `/panel/customers/${id}`).expect(200);
    expect(await prisma.workspaceCustomer.findUnique({ where: { id } })).toMatchObject({ name: '—', phone: null, email: null, address: null, note: null });
    expect(await prisma.staffSlotBlock.count({ where: { workspaceCustomerId: id } })).toBe(0);
    await as('owner', 'post', '/panel/customers', { name: '  ' }).expect(400);
    await as('owner', 'post', '/panel/customers', { name: 'x', email: 'no' }).expect(400);
  });

  it('makes a new invoice or appointment wait for a removal, and refuses it afterwards', async () => {
    const id = await add('owner', `Race ${suffix}`);
    const lineItems = [{ description: 'x', quantity: 1, unitPrice: 100 }];
    const block = await prisma.staffSlotBlock.create({
      data: { staffId: people.owner.id, workspaceId: business.owner, workspaceCustomerId: id, reason: 'Call Sam at 416 555 0100', startAt: new Date(Date.now() - 7_200_000), endAt: new Date(Date.now() - 3_600_000) },
    });
    let late: Promise<{ status: number }[]> = Promise.resolve([]);
    await prisma.$transaction(async (tx) => {
      await tx.workspaceCustomer.update({ where: { id }, data: { archivedAt: new Date() } });
      late = Promise.all([
        as('owner', 'post', '/invoices', { workspaceCustomerId: id, lineItems }),
        as('owner', 'post', '/panel/appointments', { customerId: id, job: 'x', startAt: at(6), minutes: 30 }),
      ]);
      await new Promise((resolve) => { setTimeout(resolve, 500); });
    });
    expect((await late).map(({ status }) => status)).toEqual([404, 404]);

    // A draft that was thrown away keeps no name, and neither does a past appointment.
    await prisma.workspaceCustomer.update({ where: { id }, data: { archivedAt: null } });
    await prisma.invoice.create({ data: { workspaceId: business.owner, workspaceCustomerId: id, lineItems, subtotal: 100, total: 100, archivedAt: new Date() } });
    await as('owner', 'delete', `/panel/customers/${id}`).expect(200);
    expect(await prisma.workspaceCustomer.findUnique({ where: { id } })).toMatchObject({ name: '—', phone: null });
    expect((await prisma.staffSlotBlock.findUnique({ where: { id: block.id } }))?.reason).toBe('—');
  });

  it('writes an appointment only in free time, and an app booking cannot take that time', async () => {
    const customerId = await add('owner', `Time ${suffix}`);
    const time = (startAt: string, minutes = 60) => as('owner', 'post', '/panel/appointments', { customerId, job: 'Fix a tap', startAt, minutes });
    const { id } = (await time(at(10)).expect(201)).body.data;
    expect((await time('2031-05-05T10:30:00.000Z').expect(409)).body.code).toBe('TIME_TAKEN');
    await time(at(11)).expect(201);
    const race = await Promise.all([time(at(20)), time(at(20)), time(at(20))]);
    expect(race.map(({ status }) => status).sort()).toEqual([201, 409, 409]);

    await order(at(14));
    await time('2031-05-05T14:30:00.000Z').expect(409);
    await time(at(15)).expect(201);
    const booking = { id: 'new', scheduleFlexibility: 'specific' };
    const book = (time: string, durationMinutes?: number) =>
      prisma.$transaction((tx) => assertProviderHasRoom(tx, { ...booking, scheduledAt: new Date(time) }, people.owner.id, { durationMinutes }));
    await expect(book('2031-05-05T10:20:00.000Z')).rejects.toBeInstanceOf(ProviderCapacityExceededError);
    // It starts before the appointment and would still be going on.
    await expect(book('2031-05-05T09:30:00.000Z')).rejects.toBeInstanceOf(ProviderCapacityExceededError);
    await book('2031-05-05T09:30:00.000Z', 30);
    await book(at(17));

    const walkIn = await order(at(7));
    await prisma.order.update({ where: { id: walkIn.id }, data: { scheduleFlexibility: 'asap', entryPoint: 'direct' } });
    await time('2031-05-05T07:15:00.000Z').expect(409);
    await prisma.order.delete({ where: { id: walkIn.id } });

    await order(at(18), 'matched');
    const list = async () => (await as('owner', 'get', `/panel/calendar?from=${at(0)}&to=${at(23)}`).expect(200)).body.data as { id: string; from: string; job: string; customer: string }[];
    // A match that still waits for the customer is not an appointment.
    expect((await list()).map(({ from }) => from)).toEqual(['own', 'own', 'app', 'own', 'own']);
    await as('other', 'delete', `/panel/appointments/${id}`, undefined, 'other').expect(404);
    const theirs = (await as('staff', 'post', '/panel/appointments', { customerId, job: 'Mine', startAt: at(21), minutes: 30 }).expect(201)).body.data.id;
    await as('staff', 'delete', `/panel/appointments/${theirs}`).expect(200);
    // Staff see the calendar, but remove only what they wrote themselves.
    await as('staff', 'delete', `/panel/appointments/${id}`).expect(404);
    await as('owner', 'delete', `/panel/appointments/${id}`).expect(200);
    expect((await list()).some((one) => one.id === id)).toBe(false);
    await as('owner', 'get', `/panel/calendar?from=${at(0)}&to=2032-05-05T00:00:00.000Z`).expect(400);
  });

  it('makes an invoice for an own customer, which stays when the customer is removed', async () => {
    const id = await add('owner', `Bill ${suffix}`, { address: '9 Synthetic Road' });
    const lineItems = [{ description: 'Tap', quantity: 2, unitPrice: 4_550 }];
    const made = (await as('owner', 'post', '/invoices', { workspaceCustomerId: id, lineItems, tax: 1_183 }).expect(201)).body.data;
    expect(made).toMatchObject({ subtotal: 9_100, total: 10_283, status: 'DRAFT', workspaceCustomer: { name: `Bill ${suffix}` } });
    await as('owner', 'post', '/invoices', { workspaceCustomerId: id, customerId: people.buyer.id, lineItems }).expect(400);
    await as('owner', 'post', '/invoices', { workspaceCustomerId: id, lineItems: [{ description: 'x', quantity: 100_000, unitPrice: 1_000_000 }] }).expect(400);

    await as('owner', 'post', '/invoices', { workspaceCustomerId: id, lineItems: Array(101).fill(lineItems[0]) }).expect(400);
    await as('owner', 'put', `/invoices/${made.id}`, { lineItems: [{ description: 'x', quantity: 100_000, unitPrice: 1_000_000 }] }).expect(400);

    await as('owner', 'delete', `/panel/customers/${id}`).expect(200);
    const sheet = (await as('owner', 'get', `/invoices/${made.id}`).expect(200)).body.data;
    expect(sheet).toMatchObject({ workspace: { name: `owner ${suffix}` }, workspaceCustomer: { name: `Bill ${suffix}`, address: '9 Synthetic Road' } });
    await as('other', 'get', `/invoices/${made.id}`, undefined, 'other').expect(404);
    expect((await as('owner', 'get', `/invoices?search=${encodeURIComponent(`Bill ${suffix}`)}`)).body.total).toBe(1);
    await as('owner', 'get', `/invoices/${made.id}/pdf`).expect(200).expect('Content-Type', /pdf/);
    // An old invoice of any size becomes a PDF of a few pages.
    const long = await prisma.invoice.create({ data: { workspaceId: business.owner, lineItems: Array(3_000).fill({ description: 'x'.repeat(300), quantity: 1, unitPrice: 1 }), subtotal: 1, total: 1, notes: 'n'.repeat(5_000) } });
    const pdf = await as('owner', 'get', `/invoices/${long.id}/pdf`).buffer(true).parse((res, done) => { const parts: Buffer[] = []; res.on('data', (part: Buffer) => parts.push(part)); res.on('end', () => done(null, Buffer.concat(parts))); });
    const pages = (pdf.body as Buffer).toString('latin1').match(/\/Type \/Page\b/g)!.length;
    expect(pages).toBeGreaterThan(5);
    expect(pages).toBeLessThan(25);
    await prisma.invoice.delete({ where: { id: long.id } });

    await as('owner', 'post', `/invoices/${made.id}/send`).expect(200);
    expect((await as('owner', 'get', '/panel')).body.data).toMatchObject({ name: `owner ${suffix}`, unpaid: { count: 1, cents: 10_283 }, requests: 0 });
    await as('owner', 'post', '/invoices', { workspaceCustomerId: id, lineItems }).expect(404);
  });

  it('shows the price, the commission and the share of every service', async () => {
    await prisma.providerServicePackage.create({ data: { providerId: people.owner.id, workspaceId: business.owner, serviceCatalogId: catalog, name: 'Tap', finalPrice: 150 } });
    expect((await as('owner', 'get', '/panel/prices')).body.data).toMatchObject({ rate: 0.1, prices: [{ name: 'Tap', description: null, minutes: null, price: 150, fee: 15, share: 135 }] });
  });

  it('clears the words of a service, and names a taken name', async () => {
    const service = (name: string) => prisma.providerServicePackage.create({ data: { providerId: people.owner.id, workspaceId: business.owner, serviceCatalogId: catalog, name, finalPrice: 10, description: 'Old words', durationMinutes: 60 } });
    const [first] = [await service('Drain'), await service('Boiler')];
    const change = (body: object) => request(app).put(`/api/workspaces/${business.owner}/service-packages/${first.id}`).set('Authorization', `Bearer ${people.owner.token}`).send(body);
    await change({ description: null, durationMinutes: null }).expect(200);
    expect(await prisma.providerServicePackage.findUnique({ where: { id: first.id } })).toMatchObject({ name: 'Drain', description: null, durationMinutes: null });
    expect((await change({ name: 'Boiler' }).expect(409)).body.code).toBe('NAME_TAKEN');
  });
});
