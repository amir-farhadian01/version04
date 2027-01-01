import { describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

// Every database call answers "nothing there": only the role check is under test.
vi.mock('../lib/db.js', () => {
  const call = () => Promise.resolve(null);
  const model = () => new Proxy({}, { get: () => call });
  return { default: new Proxy({}, { get: (_t, key) => (key === 'then' ? undefined : key === '$transaction' ? call : model()) }) };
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

const app = express();
app.use(express.json());
app.use('/api/admin', admin);
app.use('/api/admin/kyc', kyc);
app.use('/api/admin/payments', payments);
app.use('/api/admin/disputes', disputes);
app.use('/api/admin/home', home);
app.use('/api/admin/service-definitions', definitions);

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
];

describe('support and finance look, owner and platform admin decide', () => {
  it.each(MANAGERS_ONLY)('%s %s', async (method, path) => {
    for (const role of ['support', 'finance']) expect((await send(method, path, role)).status).toBe(403);
    for (const role of ['owner', 'platform_admin']) expect((await send(method, path, role)).status).not.toBe(403);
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
