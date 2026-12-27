// @vitest-environment node
/**
 * T2 checks for INTEGRATION-20261217 against a real PostgreSQL.
 * Opt-in only: RUN_POSTGRES_T2=1 and a DATABASE_URL on 127.0.0.1 whose database
 * name starts with "cycle" (a disposable target), mirroring the order persistence test.
 */
import { afterAll, describe, expect, it, vi } from 'vitest';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { OrderPhase, OrderStatus } from '@prisma/client';
import prisma from '../../lib/db.js';
import { signAccessToken } from '../../lib/jwt.js';

const google = vi.hoisted(() => ({ verifyIdToken: vi.fn() }));
vi.mock('google-auth-library', () => ({ OAuth2Client: class { verifyIdToken = google.verifyIdToken; } }));
vi.mock('../../lib/rateLimiter.js', () => ({ authLimiter: (_q: unknown, _s: unknown, next: () => void) => next() }));

const databaseUrl = process.env.DATABASE_URL;
const isolatedTarget = (() => {
  try {
    const target = new URL(databaseUrl ?? '');
    return target.hostname === '127.0.0.1' && target.pathname.slice(1).startsWith('cycle');
  } catch {
    return false;
  }
})();
const describePostgres = process.env.RUN_POSTGRES_T2 === '1' && isolatedTarget ? describe : describe.skip;

const suffix = `t2-${Date.now()}`;
const created = { userIds: [] as string[], companyIds: [] as string[], orderIds: [] as string[], catalogIds: [] as string[] };

async function makeUser(tag: string, role: 'customer' | 'provider' | 'support' = 'customer') {
  const email = `${tag}-${suffix}@example.invalid`;
  const user = await prisma.user.create({ data: { email, normalizedEmail: email, role, status: 'active', onboardingInterests: [] } });
  created.userIds.push(user.id);
  return user;
}

function bearer(userId: string, role: string) {
  return `Bearer ${signAccessToken({ userId, role, email: `${userId}@example.invalid` })}`;
}

describePostgres('INTEGRATION-20261217 T2 (PostgreSQL, disposable target only)', () => {
  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { actorId: { in: created.userIds } } });
    if (created.orderIds.length) await prisma.order.deleteMany({ where: { id: { in: created.orderIds } } });
    if (created.companyIds.length) {
      await prisma.companyUser.deleteMany({ where: { companyId: { in: created.companyIds } } });
      await prisma.company.deleteMany({ where: { id: { in: created.companyIds } } });
    }
    if (created.catalogIds.length) await prisma.serviceCatalog.deleteMany({ where: { id: { in: created.catalogIds } } });
    await prisma.usernameHistory.deleteMany({ where: { userId: { in: created.userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: created.userIds } } });
    await prisma.$disconnect();
  });

  it('CRM: owner and staff get customers; a client member and an outsider are refused', async () => {
    const { default: crmRoutes } = await import('../workspaceCrm.js');
    const app = express().use(express.json()).use('/api/workspace', crmRoutes);
    const owner = await makeUser('crm-owner', 'provider');
    const staff = await makeUser('crm-staff', 'provider');
    const client = await makeUser('crm-client');
    const outsider = await makeUser('crm-outsider');
    const workspace = await prisma.company.create({ data: { ownerId: owner.id, name: `CRM ${suffix}`, slug: `crm-${suffix}` } });
    created.companyIds.push(workspace.id);
    await prisma.companyUser.createMany({ data: [
      { companyId: workspace.id, userId: staff.id, role: 'staff' },
      { companyId: workspace.id, userId: client.id, role: 'client' },
    ] });

    const path = `/api/workspace/${workspace.id}/crm/customers`;
    expect((await request(app).get(path).set('Authorization', bearer(owner.id, 'provider'))).status).toBe(200);
    expect((await request(app).get(path).set('Authorization', bearer(staff.id, 'provider'))).status).toBe(200);
    expect((await request(app).get(path).set('Authorization', bearer(client.id, 'customer'))).status).toBe(403);
    expect((await request(app).get(path).set('Authorization', bearer(outsider.id, 'customer'))).status).toBe(403);

    // Sibling routes that expose the same customer data.
    const { default: invoiceRoutes } = await import('../invoices.js');
    const { default: financeRoutes } = await import('../workspaceFinance.js');
    const { default: dashboardRoutes } = await import('../workspaceDashboard.js');
    const sibling = express().use(express.json()).use('/api/workspace', invoiceRoutes, financeRoutes, dashboardRoutes);
    for (const route of ['invoices', 'finance/summary', 'dashboard']) {
      const url = `/api/workspace/${workspace.id}/${route}`;
      const asClient = await request(sibling).get(url).set('Authorization', bearer(client.id, 'customer'));
      const asOwner = await request(sibling).get(url).set('Authorization', bearer(owner.id, 'provider'));
      expect([route, asClient.status]).toEqual([route, 403]);
      expect([route, asOwner.status === 403]).toEqual([route, false]);
    }

    // Invoices can only name this workspace's customers.
    const { default: workspaceRoutes } = await import('../workspaces.js');
    const ws = express().use(express.json()).use('/api/workspaces', workspaceRoutes);
    const foreign = await request(ws).post(`/api/workspaces/${workspace.id}/crm/invoices`).set('Authorization', bearer(owner.id, 'provider'))
      .send({ customerId: outsider.id, lineItems: [], subtotal: 1, total: 1 });
    expect(foreign.status).toBe(404);
    const foreignViaInvoices = await request(sibling).post(`/api/workspace/${workspace.id}/invoices`).set('Authorization', bearer(owner.id, 'provider'))
      .send({ customerId: outsider.id, lineItems: [{ description: 'x', quantity: 1, unitPrice: 1 }] });
    expect(foreignViaInvoices.status).toBe(404);

    for (const route of ['finance', 'dashboard/overview', 'inbox-attempts']) {
      const asClient = await request(ws).get(`/api/workspaces/${workspace.id}/${route}`).set('Authorization', bearer(client.id, 'customer'));
      expect([route, asClient.status]).toEqual([route, 403]);
    }
  });

  it('Sign-in: register, log in with a differently-cased email, and refuse Google linking to that password account', async () => {
    process.env.GOOGLE_CLIENT_ID = 't2-google-client';
    const { default: authRoutes } = await import('../auth.js');
    const app = express().use(express.json()).use(cookieParser()).use('/api/auth', authRoutes);
    const email = `signin-${suffix}@example.invalid`;

    const password = crypto.randomUUID();
    const reg = await request(app).post('/api/auth/register').send({ email: email.toUpperCase(), password, firstName: 'Tara', lastName: 'Two' });
    expect(reg.status).toBe(201);
    created.userIds.push(reg.body.user.id);
    const stored = await prisma.user.findUnique({ where: { id: reg.body.user.id } });
    expect(stored?.email).toBe(email);

    const login = await request(app).post('/api/auth/login').send({ login: email.toUpperCase(), password });
    expect(login.status).toBe(200);
    expect(login.body.accessToken).toBeTruthy();
    expect((await request(app).post('/api/auth/login').send({ login: email, password: crypto.randomUUID() })).body.code).toBe('INVALID_CREDENTIALS');

    google.verifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: `g-${suffix}`, email, email_verified: true }) });
    const social = await request(app).post('/api/auth/google').send({ idToken: 'token' });
    expect(social.status).toBe(409);
    expect(social.body.code).toBe('PASSWORD_ACCOUNT_EXISTS');
    expect((await prisma.user.findUnique({ where: { id: reg.body.user.id } }))?.googleId).toBeNull();

    google.verifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: `g2-${suffix}`, email: `new-${email}`, email_verified: true, name: 'New Person' }) });
    const fresh = await request(app).post('/api/auth/google').send({ idToken: 'token' });
    expect(fresh.status).toBe(201);
    created.userIds.push(fresh.body.user.id);
    expect(fresh.body.user.username).toBeTruthy();
  });

  it('Pilot support: raw SQL runs, opens one case for a stalled order, and never opens a second', async () => {
    const { requestPilotSupportCase, readPilotSupportCase, advancePilotSupportCase } = await import('../../lib/pilotSupportStore.js');
    const customer = await makeUser('pilot-customer');
    const operator = await makeUser('pilot-operator', 'support');
    const catalog = await prisma.serviceCatalog.create({ data: { name: `Pilot ${suffix}`, category: 'test', slug: `pilot-${suffix}` } });
    created.catalogIds.push(catalog.id);
    const order = await prisma.order.create({ data: {
      customerId: customer.id, serviceCatalogId: catalog.id, schemaSnapshot: {}, answers: {}, photos: [],
      description: 'Synthetic stalled order.', scheduleFlexibility: 'asap', address: 'Synthetic',
      status: OrderStatus.matching, phase: OrderPhase.offer, autoMatchExhausted: true,
      lastSubmitMatchOutcome: 'capacity_exceeded',
    } });
    created.orderIds.push(order.id);

    expect(await readPilotSupportCase(order.id, customer.id)).toBeNull();
    expect((await requestPilotSupportCase(order.id, customer.id, operator.id)).kind).toBe('created');
    expect((await requestPilotSupportCase(order.id, customer.id, operator.id)).kind).toBe('existing');
    expect(await advancePilotSupportCase(order.id, operator.id, 'in_review')).toBe('updated');
    expect(await readPilotSupportCase(order.id, customer.id)).toMatchObject({ status: 'in_review' });
    expect((await prisma.order.findUnique({ where: { id: order.id } }))?.lastSubmitMatchOutcome).toBe('capacity_exceeded');
  });
});
