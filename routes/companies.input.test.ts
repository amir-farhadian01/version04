import express, { type NextFunction, type Request, type Response } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  company: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  user: { update: vi.fn() },
  businessPortfolio: { upsert: vi.fn() },
}));
const setLocation = vi.hoisted(() => vi.fn());
vi.mock('../lib/db.js', () => ({ default: db }));
vi.mock('../lib/auth.middleware.js', () => ({
  authenticate: (req: Request & { user?: unknown }, _res: Response, next: NextFunction) => {
    req.user = { userId: 'owner-1', role: 'customer' };
    next();
  },
}));
vi.mock('../lib/locationCache.js', () => ({ setWorkspaceLocation: setLocation }));

import companiesRouter from './companies.js';

const app = express();
app.use(express.json());
app.use('/api/companies', companiesRouter);
const save = (body: object, path = '/ws-1') => request(app).put(`/api/companies${path}`).send(body);
const saved = () => db.company.update.mock.calls[0][0].data;

describe('what the owner may save about a business', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    db.company.findUnique.mockResolvedValue({ id: 'ws-1', ownerId: 'owner-1' });
    db.company.update.mockResolvedValue({ id: 'ws-1' });
    db.company.create.mockResolvedValue({ id: 'ws-1' });
  });

  it('saves the fields of the business and leaves out every other one', async () => {
    await save({
      name: ' Clean Co ', address: '1 Main St', kycStatus: 'verified', ownerId: 'x', stripeChargesEnabled: true,
      interacEmail: 'x@example.test', deliveryOperationsEnabled: true, licenseNumber: '1', members: { create: { userId: 'x' } },
    }).expect(200);
    expect(saved()).toEqual({ name: 'Clean Co', address: '1 Main St' });
  });

  it('saves a place on the map for matching, and refuses one that is not on it', async () => {
    await save({ location: { lat: 43.65, lng: -79.47 } }).expect(200);
    expect(saved()).toEqual({ location: { lat: 43.65, lng: -79.47 } });
    expect(setLocation).toHaveBeenCalledWith('ws-1', 43.65, -79.47);
    const res = await save({ location: { lat: 143, lng: 0 } }).expect(400);
    expect(res.body.field).toBe('location');
  });

  it.each(['', '/portfolio'])('refuses a link that runs code (%s)', async (path) => {
    for (const body of [{ website: 'javascript:alert(1)' }, { logoUrl: 'data:text/html,x' }, { socialLinks: { instagram: 'javascript:x' } },
      { socialLinks: { instagram: 'java\tscript:x' } }, { socialLinks: { instagram: '\u0001javascript:x' } }, { socialLinks: { instagram: '//evil.example' } }]) {
      await save(body, `/ws-1${path}`).expect(400);
    }
    expect(db.company.update).not.toHaveBeenCalled();
    await save({ website: '', socialLinks: { instagram: '@cleanco', web: 'https://example.test' } }, `/ws-1${path}`).expect(200);
    expect(saved()).toEqual({ website: null, socialLinks: { instagram: '@cleanco', web: 'https://example.test' } });
  });

  it('refuses the business of somebody else', async () => {
    db.company.findUnique.mockResolvedValue({ id: 'ws-1', ownerId: 'owner-2' });
    await save({ name: 'Mine' }).expect(403);
  });

  it('creates a business that still has to be verified, and needs a name', async () => {
    db.company.findUnique.mockResolvedValue(null);
    await request(app).post('/api/companies').send({ about: 'x' }).expect(400);
    await request(app).post('/api/companies').send({ name: 'Clean Co', kycStatus: 'verified' }).expect(201);
    expect(db.company.create).toHaveBeenCalledWith({ data: { name: 'Clean Co', ownerId: 'owner-1' } });
  });
});
