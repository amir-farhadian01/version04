import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

const { findUnique, upsert } = vi.hoisted(() => ({ findUnique: vi.fn(), upsert: vi.fn() }));

vi.mock('../lib/db.js', () => ({ default: { systemConfig: { findUnique, upsert, create: vi.fn() } } }));
// Test stand-in for the real sign-in: the role comes from a header, the role checks stay real.
vi.mock('../lib/auth.middleware.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/auth.middleware.js')>();
  const authenticate = (req: any, _res: any, next: any) => {
    req.user = { userId: 'u-1', role: req.headers['x-test-role'], email: 'x@example.invalid' };
    next();
  };
  return { ...actual, authenticate };
});

import adminRoutes from './admin.js';

const app = express();
app.use(express.json());
app.use('/api/admin', adminRoutes);

const saved = {
  id: 'c-1',
  key: 'global',
  commissionRate: 10,
  integrations: { stripe: { publishableKey: 'pk_test_x', secretKey: 'synthetic-secret', webhookSecret: 'synthetic-hook', enabled: true } },
};

beforeEach(() => {
  vi.clearAllMocks();
  findUnique.mockResolvedValue(saved);
  upsert.mockImplementation(async ({ update }) => ({ ...saved, ...update }));
});

const read = (role: string) => request(app).get('/api/admin/config').set('x-test-role', role);
const save = (role: string, body: object) => request(app).put('/api/admin/config').set('x-test-role', role).send(body);

describe('the Stripe secrets stay on the server', () => {
  it.each(['owner', 'platform_admin', 'support', 'finance'])('are not sent to the role %s', async (role) => {
    const res = await read(role);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toMatch(/synthetic-(secret|hook)/);
    expect(res.body).toMatchObject({ stripeSecretKeySet: true, stripeWebhookSecretSet: true, stripePublishableKey: 'pk_test_x' });
  });

  it('are kept when other settings are saved, and are not in the answer', async () => {
    const res = await save('owner', { commissionRate: 12 });
    expect(res.status).toBe(200);
    expect(upsert.mock.lastCall?.[0].update.integrations.stripe).toEqual(saved.integrations.stripe);
    expect(JSON.stringify(res.body)).not.toMatch(/synthetic-(secret|hook)/);
  });

  it('are replaced when a new one is typed', async () => {
    await save('platform_admin', { stripeSecretKey: 'new-synthetic', stripeWebhookSecret: '' });
    expect(upsert.mock.lastCall?.[0].update.integrations.stripe).toMatchObject({ secretKey: 'new-synthetic', webhookSecret: 'synthetic-hook' });
  });

  it.each(['support', 'finance', 'customer'])('cannot be changed by the role %s', async (role) => {
    expect((await save(role, { commissionRate: 0 })).status).toBe(403);
    expect(upsert).not.toHaveBeenCalled();
  });

  it('refuses a secret key typed into the publishable field', async () => {
    expect((await save('owner', { stripePublishableKey: 'sk_synthetic' })).status).toBe(400);
    expect(upsert).not.toHaveBeenCalled();
  });

  it('refuses settings of the wrong kind', async () => {
    expect((await save('owner', { commissionRate: 'free' })).status).toBe(400);
    expect(upsert).not.toHaveBeenCalled();
  });
});
