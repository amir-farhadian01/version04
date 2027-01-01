import { describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

const { access, upsert } = vi.hoisted(() => ({ access: vi.fn(), upsert: vi.fn() }));
vi.mock('../lib/db.js', () => ({ default: {
  company: { findUnique: vi.fn().mockResolvedValue({ name: 'A' }) },
  businessHours: { findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn(), upsert },
  $transaction: vi.fn().mockResolvedValue([]),
} }));
vi.mock('../lib/auth.middleware.js', () => ({ authenticate: (req: any, _res: any, next: any) => { req.user = { userId: 'u' }; next(); } }));
vi.mock('../lib/workspaceAccess.js', async (importOriginal) => ({ ...(await importOriginal<object>()), assertWorkspaceCrmAccess: access }));

const { default: router } = await import('./businessPanel.js');
const app = express();
app.use(express.json());
app.use('/api/workspace', router);

const week = Array.from({ length: 7 }, (_, dayOfWeek) => ({ dayOfWeek, isOpen: dayOfWeek !== 0, openTime: '09:00', closeTime: '17:00' }));
const save = (hours: unknown) => request(app).put('/api/workspace/w1/panel/hours').send({ hours });

describe('opening hours of a business', () => {
  it('are saved for an owner and refused to an employee', async () => {
    access.mockResolvedValue({ role: 'owner' });
    expect((await save(week)).status).toBe(200);
    expect(upsert).toHaveBeenCalledTimes(7);
    access.mockResolvedValue({ role: 'staff' });
    expect((await save(week)).status).toBe(403);
  });

  it('need a whole week that closes after it opens', async () => {
    access.mockResolvedValue({ role: 'owner' });
    expect((await save(week.slice(1))).status).toBe(400);
    expect((await save(week.map((day) => ({ ...day, closeTime: '08:00' })))).status).toBe(400);
    expect((await save(week.map((day) => ({ ...day, closeTime: '01:00' })))).status).toBe(200);
    expect((await save(week.map((day) => ({ ...day, dayOfWeek: 1 })))).status).toBe(400);
  });
});
