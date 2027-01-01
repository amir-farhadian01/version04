import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

const { create, findMany } = vi.hoisted(() => ({ create: vi.fn(), findMany: vi.fn() }));

vi.mock('../lib/db.js', () => ({ default: { transaction: { create, findMany } } }));
// Test stand-in for the real sign-in: the role comes from a header, the role check stays real.
vi.mock('../lib/auth.middleware.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/auth.middleware.js')>();
  const authenticate = (req: any, _res: any, next: any) => {
    req.user = { userId: 'u-1', role: req.headers['x-test-role'], email: 'x@example.invalid' };
    next();
  };
  return { ...actual, authenticate };
});

import transactionRoutes from './transactions.js';

const app = express();
app.use(express.json());
app.use('/api/transactions', transactionRoutes);

const fake = { type: 'income', amount: 100, category: 'order_payment_capture', description: 'order:o-1|fake' };

beforeEach(() => {
  vi.clearAllMocks();
  create.mockResolvedValue({ id: 't-1' });
  findMany.mockResolvedValue([]);
});

describe('payment records', () => {
  it.each(['customer', 'provider', 'staff', 'developer', 'support'])('cannot be written by the role %s', async (role) => {
    const res = await request(app).post('/api/transactions').set('x-test-role', role).send(fake);
    expect(res.status).toBe(403);
    expect(create).not.toHaveBeenCalled();
  });

  it('can be written by finance, with a real amount', async () => {
    const post = (body: object) => request(app).post('/api/transactions').set('x-test-role', 'finance').send(body);
    expect((await post(fake)).status).toBe(201);
    expect((await post({ type: 'income', amount: 'much' })).status).toBe(400);
    for (const amount of ['', null]) expect((await post({ type: 'income', amount })).status).toBe(400);
  });

  it('are listed without the email of the customer for a business', async () => {
    await request(app).get('/api/transactions').set('x-test-role', 'provider');
    expect(findMany.mock.lastCall?.[0].include.customer.select.email).toBe(false);
  });
});
