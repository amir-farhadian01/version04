import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

const { findUnique, findMany, update } = vi.hoisted(() => ({ findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn() }));

vi.mock('../lib/db.js', () => ({
  default: {
    ticket: { findUnique, findMany, update },
    user: { findUnique: vi.fn().mockResolvedValue({ displayName: 'Test' }) },
  },
}));

// Test stand-in for the real sign-in: who is calling comes from headers.
vi.mock('../lib/auth.middleware.js', () => ({
  authenticate: (req: any, _res: any, next: any) => {
    req.user = { userId: req.headers['x-test-user'], role: req.headers['x-test-role'] ?? 'customer', email: 'x@example.invalid' };
    next();
  },
}));

import ticketRoutes from './tickets.js';

const app = express();
app.use(express.json());
app.use('/api/tickets', ticketRoutes);

const ticket = {
  id: 't-1',
  creatorId: 'anna',
  recipientId: 'ben',
  type: 'client_to_provider',
  messages: [{ text: '[hidden]', originalText: 'Call 604-555-0142', senderId: 'anna' }],
};
const as = (test: request.Test, user: string, role = 'customer') => test.set('x-test-user', user).set('x-test-role', role);

beforeEach(() => {
  vi.clearAllMocks();
  findUnique.mockResolvedValue(ticket);
  findMany.mockResolvedValue([ticket]);
  update.mockResolvedValue(ticket);
});

describe('a ticket is open only to its two people and the support team', () => {
  it('answers a stranger as if the ticket did not exist', async () => {
    for (const call of [
      as(request(app).get('/api/tickets/t-1'), 'eve'),
      as(request(app).put('/api/tickets/t-1/message'), 'eve').send({ text: 'hi' }),
      as(request(app).put('/api/tickets/t-1/status'), 'eve').send({ status: 'closed' }),
    ]) {
      expect((await call).status).toBe(404);
    }
    expect(update).not.toHaveBeenCalled();
  });

  it('never gives the two people the text from before masking', async () => {
    for (const call of [
      as(request(app).get('/api/tickets/t-1'), 'ben'),
      as(request(app).get('/api/tickets'), 'anna'),
    ]) {
      const res = await call;
      expect(res.status).toBe(200);
      expect(JSON.stringify(res.body)).not.toContain('604-555-0142');
    }
  });

  it('lists only own tickets, without email addresses, and everything for support', async () => {
    await as(request(app).get('/api/tickets'), 'anna');
    expect(findMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: { creatorId: 'anna' } }));
    expect(findMany.mock.lastCall?.[0].include.recipient.select.email).toBe(false);
    await as(request(app).get('/api/tickets'), 'sam', 'support');
    expect(findMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: {} }));
  });

  it('lets a person write and close their own support ticket, but not a business conversation', async () => {
    const refused = await as(request(app).put('/api/tickets/t-1/status'), 'anna').send({ status: 'closed' });
    expect(refused.status).toBe(403);
    findUnique.mockResolvedValue({ ...ticket, type: 'general', messages: [] });
    expect((await as(request(app).put('/api/tickets/t-1/message'), 'anna').send({ text: 'hi' })).status).toBe(200);
    expect((await as(request(app).put('/api/tickets/t-1/status'), 'anna').send({ status: 'closed' })).status).toBe(200);
  });

  it('lets the support team read the whole ticket', async () => {
    const res = await as(request(app).get('/api/tickets/t-1'), 'sam', 'support');
    expect(JSON.stringify(res.body)).toContain('604-555-0142');
  });

  it('does not let a message to a business skip the chat checks', async () => {
    const res = await as(request(app).put('/api/tickets/t-1/message'), 'anna').send({ text: 'Call 604-555-0142' });
    expect(res.status).toBe(403);
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses a status that does not exist', async () => {
    const res = await as(request(app).put('/api/tickets/t-1/status'), 'anna').send({ status: 'anything' });
    expect(res.status).toBe(400);
  });
});
