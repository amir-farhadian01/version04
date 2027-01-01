import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

const { roomFindMany, messageFindMany, messageCreate, roomUpdate } = vi.hoisted(() => ({
  roomFindMany: vi.fn(),
  messageFindMany: vi.fn(),
  messageCreate: vi.fn(),
  roomUpdate: vi.fn(),
}));

vi.mock('../lib/db.js', () => ({
  default: {
    chatRoom: { findMany: roomFindMany, update: roomUpdate },
    chatMessage: { findMany: messageFindMany, create: messageCreate, count: vi.fn().mockResolvedValue(0) },
    user: { findUnique: vi.fn().mockResolvedValue({ displayName: 'Test', role: 'customer' }) },
  },
}));

// Test stand-in for the real sign-in: the role comes from a header, and requireRole stays real.
vi.mock('../lib/auth.middleware.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/auth.middleware.js')>();
  return {
    ...actual,
    authenticate: (req: any, res: any, next: any) => {
      const role = req.headers['x-test-role'];
      if (!role) return res.status(401).json({ error: 'Unauthorized' });
      req.user = { userId: 'user-1', role, email: 'x@example.invalid' };
      next();
    },
  };
});

import chatRoutes from './chat.js';

const app = express();
app.use(express.json());
app.use('/api/chat', chatRoutes);

const ROOM = '/api/chat/rooms/room-1/messages';

beforeEach(() => {
  vi.clearAllMocks();
  roomFindMany.mockResolvedValue([{ id: 'room-1', name: 'Room' }]);
  messageFindMany.mockResolvedValue([]);
  messageCreate.mockResolvedValue({ id: 'm-1', text: 'hi' });
  roomUpdate.mockResolvedValue({});
});

describe('generic chat rooms are limited to platform staff', () => {
  it.each(['customer', 'provider', 'staff', 'client', 'support', 'finance'])(
    'refuses GET /rooms for role %s',
    async (role) => {
      const res = await request(app).get('/api/chat/rooms').set('x-test-role', role);
      expect(res.status).toBe(403);
      expect(roomFindMany).not.toHaveBeenCalled();
    },
  );

  it.each(['customer', 'provider', 'staff', 'client', 'support', 'finance'])(
    'refuses reading messages for role %s',
    async (role) => {
      const res = await request(app).get(ROOM).set('x-test-role', role);
      expect(res.status).toBe(403);
      expect(messageFindMany).not.toHaveBeenCalled();
    },
  );

  it.each(['customer', 'provider', 'staff', 'client', 'support', 'finance'])(
    'refuses posting a message for role %s',
    async (role) => {
      const res = await request(app).post(ROOM).set('x-test-role', role).send({ text: 'hello' });
      expect(res.status).toBe(403);
      expect(messageCreate).not.toHaveBeenCalled();
    },
  );

  it('refuses a request with no sign-in', async () => {
    const res = await request(app).get(ROOM);
    expect(res.status).toBe(401);
    expect(messageFindMany).not.toHaveBeenCalled();
  });

  it('still lets platform owners read rooms and messages', async () => {
    const list = await request(app).get('/api/chat/rooms').set('x-test-role', 'owner');
    expect(list.status).toBe(200);
    const msgs = await request(app).get(ROOM).set('x-test-role', 'platform_admin');
    expect(msgs.status).toBe(200);
  });
});
