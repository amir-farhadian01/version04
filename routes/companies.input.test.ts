import express, { type NextFunction, type Request, type Response } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  company: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
  user: { update: vi.fn() },
  order: { count: vi.fn() },
  businessKycSubmission: { count: vi.fn() },
  businessPortfolio: { upsert: vi.fn() },
}));
const setLocation = vi.hoisted(() => vi.fn());
vi.mock('../lib/db.js', () => ({ default: db }));
const viewer = vi.hoisted(() => ({ current: undefined as { userId: string; role: string } | undefined }));
vi.mock('../lib/auth.middleware.js', () => ({
  optionalAuthenticate: (req: Request & { user?: unknown }, _res: Response, next: NextFunction) => {
    req.user = viewer.current;
    next();
  },
  authenticate: (req: Request & { user?: unknown }, _res: Response, next: NextFunction) => {
    req.user = { userId: 'owner-1', role: 'customer' };
    next();
  },
}));
vi.mock('../lib/locationCache.js', () => ({ setWorkspaceLocation: setLocation }));
const findPlace = vi.hoisted(() => vi.fn());
vi.mock('../lib/orderPlace.js', async (original) => ({ ...await original<object>(), findOrderPlace: findPlace }));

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

  it('moves the map point with a new address, and keeps it when the address is not known', async () => {
    findPlace.mockResolvedValueOnce({ lat: 43.9, lng: -79.4 });
    await save({ address: '2 Main St, Richmond Hill, ON' }).expect(200);
    expect(saved()).toEqual({ address: '2 Main St, Richmond Hill, ON', location: { lat: 43.9, lng: -79.4 } });
    expect(setLocation).toHaveBeenCalledWith('ws-1', 43.9, -79.4);

    db.company.update.mockClear();
    findPlace.mockResolvedValueOnce('unavailable');
    await save({ address: 'Nowhere, ON' }).expect(200);
    expect(saved()).toEqual({ address: 'Nowhere, ON' });
  });

  it('does not search again for the same address, or when the point is given', async () => {
    db.company.findUnique.mockResolvedValue({ id: 'ws-1', ownerId: 'owner-1', address: '1 Main St' });
    await save({ address: '1 Main St', about: 'x' }).expect(200);
    await save({ address: '1 Main St, Unit 2' }).expect(200);
    await save({ address: '3 Main St', location: { lat: 1, lng: 2 } }).expect(200);
    expect(findPlace).not.toHaveBeenCalled();
  });

  it('gives a new business its point', async () => {
    db.company.findUnique.mockResolvedValue(null);
    findPlace.mockResolvedValueOnce({ lat: 43.9, lng: -79.4 });
    await request(app).post('/api/companies').send({ name: 'A', address: '2 Main St, Richmond Hill, ON' }).expect(201);
    expect(db.company.create.mock.calls[0][0].data.location).toEqual({ lat: 43.9, lng: -79.4 });
    expect(setLocation).toHaveBeenCalledWith('ws-1', 43.9, -79.4);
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

describe('what other people see of a business', () => {
  const stored = {
    id: 'ws-1', name: 'Clean Co', ownerId: 'owner-1', phone: '416 555 0100', address: '1 Main St', website: null, socialLinks: null,
    location: { lat: 43.651234, lng: -79.471234 }, owner: { id: 'owner-1', displayName: 'Sam' }, members: [{ userId: 'staff-1', role: 'staff' }, { userId: 'client-1', role: 'client' }],
  };
  const see = async (userId?: string, role = 'customer') => {
    viewer.current = userId ? { userId, role } : undefined;
    return (await request(app).get('/api/companies/ws-1').expect(200)).body;
  };
  beforeEach(() => {
    vi.resetAllMocks();
    db.company.findUnique.mockResolvedValue(stored);
    db.order.count.mockResolvedValue(0);
  });

  it('never reads emails or payment details from the database', async () => {
    db.company.findMany.mockResolvedValue([stored]);
    await see();
    await request(app).get('/api/companies').expect(200);
    for (const [query] of [...db.company.findUnique.mock.calls, ...db.company.findMany.mock.calls]) {
      expect(query.include).toBeUndefined();
      expect(JSON.stringify(query.select)).not.toMatch(/email|stripe|paypal|interac|square|license/i);
    }
  });

  it('shows contact details and the exact place only to those who need them', async () => {
    for (const body of [await see(), await see('stranger')]) {
      expect(body).toMatchObject({ phone: null, address: null, contactHidden: true, location: { lat: 43.65, lng: -79.47 } });
      expect(body.members).toEqual([{ userId: 'staff-1', role: 'staff' }]);
    }
    for (const body of [await see('owner-1'), await see('staff-1'), await see('x', 'support')]) {
      expect(body).toMatchObject({ phone: '416 555 0100', location: { lat: 43.651234 } });
    }
    db.order.count.mockResolvedValue(1);
    expect((await see('booked')).phone).toBe('416 555 0100');
  });

  it('keeps the name that was verified', async () => {
    db.company.findUnique.mockResolvedValue({ ...stored, type: 'solo', kycStatus: 'verified' });
    expect((await save({ name: 'Somebody Else' }).expect(409)).body.code).toBe('VERIFIED_NAME');
    db.company.findUnique.mockResolvedValue({ ...stored, type: 'solo', kycStatus: 'pending' });
    db.businessKycSubmission.count.mockResolvedValue(1);
    await save({ name: 'Somebody Else' }).expect(409);
    db.company.update.mockResolvedValue(stored);
    await save({ name: 'Clean Co', about: 'New text' }).expect(200);
  });

  it('tells nothing about the database when something fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    db.company.findUnique.mockRejectedValue(new Error('column secret_table'));
    expect((await request(app).get('/api/companies/ws-1').expect(500)).text).not.toContain('secret_table');
  });
});
