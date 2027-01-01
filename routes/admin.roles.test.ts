import { describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

const user = vi.hoisted(() => ({ row: null as object | null }));

// Every database call answers "nothing there": only the role check is under test.
vi.mock('../lib/db.js', () => {
  const call = () => Promise.resolve(null);
  const model = (name: string | symbol) => new Proxy({}, { get: (_t, method) => (name === 'user' && method === 'findUnique' ? () => Promise.resolve(user.row) : call) });
  const db: object = new Proxy({}, {
    get: (_t, key) => {
      if (key === 'then') return undefined;
      if (key === '$transaction') return (work: unknown) => (typeof work === 'function' ? work(db) : call());
      return key === '$queryRaw' ? call : model(key);
    },
  });
  return { default: db };
});
vi.mock('../lib/auth.middleware.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/auth.middleware.js')>();
  const authenticate = (req: any, _res: any, next: any) => {
    req.user = { userId: 'u-1', role: req.headers['x-test-role'], email: 'x@example.invalid' };
    next();
  };
  return { ...actual, authenticate };
});

const { default: admin } = await import('./admin.js');
const { default: kyc } = await import('./adminKyc.js');
const { default: payments } = await import('./adminPayments.js');
const { default: disputes } = await import('./adminDisputes.js');
const { default: home } = await import('./adminHomeContent.js');
const { default: definitions } = await import('./adminServiceDefinitions.js');

const { default: tree } = await import('./adminCategoriesTree.js');
const { default: contracts } = await import('./adminContracts.js');
const { default: forms } = await import('./dynamicForms.js');
const { default: personalKyc } = await import('./kyc.js');

const app = express();
app.use(express.json());
app.use('/api/admin', admin);
app.use('/api/admin/kyc', kyc);
app.use('/api/admin/payments', payments);
app.use('/api/admin/disputes', disputes);
app.use('/api/admin/home', home);
app.use('/api/admin/service-definitions', definitions);
app.use('/api/admin/categories-tree', tree);
app.use('/api/admin/contracts', contracts);
app.use('/api/forms', forms);
app.use('/api/kyc', personalKyc);

const send = (method: 'post' | 'put' | 'patch' | 'delete', path: string, role: string) =>
  request(app)[method](`/api/admin${path}`).set('x-test-role', role).send({});

const MANAGERS_ONLY: Array<['post' | 'put' | 'patch' | 'delete', string]> = [
  ['put', '/kyc/x'],
  ['post', '/legal-policies'],
  ['post', '/pages'],
  ['put', '/pages/x'],
  ['delete', '/pages/x'],
  ['post', '/kyc/personal/x/review'],
  ['post', '/kyc/business/x/review'],
  ['post', '/kyc/business/x/components/identity/review'],
  ['post', '/kyc/business/x/run-inquiries'],
  ['post', '/kyc/form-schemas'],
  ['post', '/payments/x/refund'],
  ['post', '/disputes/x/resolve'],
  ['post', '/home/banners'],
  ['delete', '/home/news/x'],
  ['put', '/home/weather-config'],
  ['post', '/service-definitions'],
  ['put', '/kyc/form-schemas/x'],
  ['put', '/kyc/business/x/trust-score'],
  ['post', '/categories-tree/reorder-category'],
  ['post', '/categories-tree/reorder-service'],
  ['post', '/categories-tree/create-child-category'],
  ['post', '/categories-tree/create-leaf-service'],
  ['post', '/contracts/x/override-supersede'],
];

describe('support and finance look, owner and platform admin decide', () => {
  it.each(MANAGERS_ONLY)('%s %s', async (method, path) => {
    for (const role of ['support', 'finance']) expect((await send(method, path, role)).status).toBe(403);
    for (const role of ['owner', 'platform_admin']) expect((await send(method, path, role)).status).not.toBe(403);
  });

  it.each([
    ['post', '/forms/admin/x/form-template'],
    ['post', '/forms/admin/x/form-template/generate'],
    ['post', '/forms/admin/x/form-template/y/publish'],
    ['put', '/forms/admin/x/form-template/y'],
    ['put', '/kyc/x/status'],
  ] as const)('%s %s, outside the admin files', async (method, path) => {
    for (const role of ['support', 'finance']) {
      expect((await request(app)[method](`/api${path}`).set('x-test-role', role).send({ status: 'verified' })).status).toBe(403);
    }
    expect((await request(app)[method](`/api${path}`).set('x-test-role', 'owner').send({})).status).not.toBe(403);
  });

  it('support cannot verify an account or give it credit', async () => {
    for (const action of ['verify', 'unverify']) {
      expect((await request(app).post('/api/admin/users/bulk').set('x-test-role', 'support').send({ ids: ['u-2'], action })).status).toBe(403);
    }
    user.row = { id: 'u-2', role: 'customer', email: 'a@example.invalid', isVerified: false, creditLimit: 0 };
    const change = (body: object) => request(app).put('/api/admin/users/u-2').set('x-test-role', 'support').send(body);
    expect((await change({ isVerified: true })).status).toBe(403);
    expect((await change({ creditLimit: 50 })).status).toBe(403);
    // The form sends the stored values back with every save.
    expect((await change({ isVerified: false, creditLimit: 0, firstName: 'A' })).status).not.toBe(403);
    user.row = null;
  });

  it('finance records a commission, support does not', async () => {
    expect((await send('post', '/payments/manual-commission', 'finance')).status).not.toBe(403);
    expect((await send('post', '/payments/manual-commission', 'support')).status).toBe(403);
  });

  it('support and finance still read', async () => {
    for (const role of ['support', 'finance']) {
      expect((await request(app).get('/api/admin/pages').set('x-test-role', role)).status).not.toBe(403);
      expect((await request(app).get('/api/admin/home/banners').set('x-test-role', role)).status).not.toBe(403);
    }
  });
});
