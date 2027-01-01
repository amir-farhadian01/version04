import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  serviceFormTemplate: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  serviceCatalog: { findUnique: vi.fn(), update: vi.fn() },
  $queryRaw: vi.fn(),
  $transaction: vi.fn(),
}));
vi.mock('../lib/db.js', () => ({ default: db }));
vi.mock('../lib/auth.middleware.js', () => {
  const pass = (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    (req as unknown as { user: { userId: string } }).user = { userId: 'admin-1' };
    next();
  };
  return { authenticate: pass, isAdmin: pass, requireRole: () => pass };
});

const { default: router } = await import('./dynamicForms.js');
const app = express();
app.use(express.json());
app.use('/f', router);

const question = { key: 'rooms', label: 'How many rooms?', type: 'number', required: true };
const draft = { id: 't1', serviceCatalogId: 'c1', isActive: false, publishedAt: null, schema: [question] };

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation(async (work: (tx: typeof db) => unknown) => work(db));
  db.serviceCatalog.findUnique.mockResolvedValue({ id: 'c1', name: 'Painting', dynamicFieldsSchema: null });
  db.serviceFormTemplate.findUnique.mockResolvedValue(draft);
  db.serviceFormTemplate.findFirst.mockResolvedValue({ version: 2 });
  db.serviceFormTemplate.create.mockImplementation(async ({ data }) => ({ id: 't3', ...data }));
  db.serviceFormTemplate.update.mockResolvedValue({ ...draft, isActive: true });
});

describe('the questions of a service', () => {
  it('publishing puts them on the service that the order wizard reads', async () => {
    const res = await request(app).post('/f/admin/c1/form-template/t1/publish');
    expect(res.status).toBe(200);
    expect(db.serviceCatalog.update.mock.calls[0][0].data.dynamicFieldsSchema.fields).toEqual([
      { id: 'rooms', label: 'How many rooms?', type: 'number', required: true, order: 0 },
    ]);
    expect(db.serviceFormTemplate.update.mock.calls[0][0].data.publishedById).toBe('admin-1');
  });

  it('a stored form that is not valid is not published', async () => {
    db.serviceFormTemplate.findUnique.mockResolvedValue({ ...draft, schema: [{ key: 'description' }] });
    expect((await request(app).post('/f/admin/c1/form-template/t1/publish')).status).toBe(400);
    expect(db.serviceCatalog.update).not.toHaveBeenCalled();
  });

  it('a version of another service is not found', async () => {
    db.serviceFormTemplate.findUnique.mockResolvedValue({ ...draft, serviceCatalogId: 'other' });
    expect((await request(app).post('/f/admin/c1/form-template/t1/publish')).status).toBe(404);
    expect((await request(app).put('/f/admin/c1/form-template/t1').send({ schema: [question] })).status).toBe(404);
  });

  it('saves a new draft with the next number and refuses a bad one', async () => {
    const res = await request(app).post('/f/admin/c1/form-template').send({ schema: [question] });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ version: 3, isActive: false });
    expect((await request(app).post('/f/admin/c1/form-template').send({ schema: [{ key: 'x' }] })).status).toBe(400);
  });

  it('asks to try again when two save at once', async () => {
    db.serviceFormTemplate.create.mockRejectedValue(Object.assign(new Error('taken'), { code: 'P2002' }));
    expect((await request(app).post('/f/admin/c1/form-template').send({ schema: [question] })).status).toBe(409);
  });

  it('never changes a version that was published', async () => {
    db.serviceFormTemplate.findUnique.mockResolvedValue({ ...draft, publishedAt: new Date() });
    expect((await request(app).put('/f/admin/c1/form-template/t1').send({ schema: [question] })).status).toBe(409);
    expect(db.serviceFormTemplate.update).not.toHaveBeenCalled();
    // The service is locked before the version is looked at.
    expect(db.$queryRaw).toHaveBeenCalled();
  });
});
