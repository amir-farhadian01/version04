import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

const { findUnique, findMany, update, create, serviceFind } = vi.hoisted(() => ({
  findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn(), create: vi.fn(), serviceFind: vi.fn(),
}));

vi.mock('../lib/db.js', () => ({
  default: {
    request: { findUnique, findMany, update, create },
    service: { findUnique: serviceFind },
    user: { findUnique: vi.fn().mockResolvedValue({ isVerified: true, phone: '1' }) },
    kYC: { findUnique: vi.fn().mockResolvedValue({ status: 'verified', type: 'personal' }) },
    notification: { create: vi.fn() },
  },
}));
vi.mock('../lib/bus.js', () => ({ publish: vi.fn() }));
// Test stand-in for the real sign-in: who is calling comes from headers.
vi.mock('../lib/auth.middleware.js', () => ({
  authenticate: (req: any, _res: any, next: any) => {
    req.user = { userId: req.headers['x-test-user'], role: req.headers['x-test-role'], email: 'x@example.invalid' };
    next();
  },
}));

import requestRoutes from './requests.js';

const app = express();
app.use(express.json());
app.use('/api/requests', requestRoutes);

const row = { id: 'r-1', customerId: 'anna', providerId: 'ben' };
const as = (test: request.Test, user: string, role = 'customer') => test.set('x-test-user', user).set('x-test-role', role);
const setStatus = (user: string, status: string, role = 'customer') =>
  as(request(app).put('/api/requests/r-1/status'), user, role).send({ status });

beforeEach(() => {
  vi.clearAllMocks();
  findUnique.mockResolvedValue(row);
  findMany.mockResolvedValue([row]);
  update.mockResolvedValue(row);
});

describe('a request is open only to its customer, its provider and the support team', () => {
  it.each(['customer', 'provider', 'staff', 'developer', 'finance'])('lists only own requests for the role %s, without emails', async (role) => {
    await as(request(app).get('/api/requests'), 'eve', role);
    const query = findMany.mock.lastCall?.[0];
    expect(query.where).toEqual({ OR: [{ customerId: 'eve' }, { providerId: 'eve' }] });
    expect(query.include.customer.select.email).toBe(false);
  });

  it('answers a stranger as if the request did not exist', async () => {
    expect((await as(request(app).get('/api/requests/r-1'), 'eve', 'staff')).status).toBe(404);
    expect((await setStatus('eve', 'cancelled')).status).toBe(404);
    expect(update).not.toHaveBeenCalled();
  });

  it('lets the customer only cancel, and the provider answer', async () => {
    expect((await setStatus('anna', 'accepted')).status).toBe(403);
    expect((await setStatus('anna', 'cancelled')).status).toBe(200);
    expect((await setStatus('ben', 'accepted', 'provider')).status).toBe(200);
    expect((await setStatus('ben', 'whatever', 'provider')).status).toBe(400);
  });

  it('lets the support team see and change every request', async () => {
    await as(request(app).get('/api/requests'), 'sam', 'support');
    expect(findMany.mock.lastCall?.[0].where).toEqual({});
    expect((await setStatus('sam', 'rejected', 'support')).status).toBe(200);
  });

  it.each([['anna', 'customer'], ['ben', 'provider'], ['sam', 'support']])('opens one request for %s', async (user, role) => {
    expect((await as(request(app).get('/api/requests/r-1'), user, role)).status).toBe(200);
    expect(findUnique.mock.lastCall?.[0].include.provider.select.email).toBe(role === 'support');
  });

  it('only names the person who offers the service', async () => {
    create.mockResolvedValue(row);
    const ask = () => as(request(app).post('/api/requests'), 'anna').send({ serviceId: 's-1', providerId: 'ben' });
    serviceFind.mockResolvedValue({ providerId: 'carl', archivedAt: null });
    expect((await ask()).status).toBe(404);
    serviceFind.mockResolvedValue({ providerId: 'ben', archivedAt: new Date() });
    expect((await ask()).status).toBe(404);
    expect(create).not.toHaveBeenCalled();
    serviceFind.mockResolvedValue({ providerId: 'ben', archivedAt: null });
    expect((await ask()).status).toBe(201);
  });
});
