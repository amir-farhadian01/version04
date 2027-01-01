import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

const { findMany, findFirst, createMany, create } = vi.hoisted(() => ({ create: vi.fn(), findMany: vi.fn(), findFirst: vi.fn(), createMany: vi.fn() }));

vi.mock('../lib/db.js', () => ({ default: { story: { create, findMany, findFirst, update: vi.fn() }, storyViewer: { findMany: vi.fn().mockResolvedValue([]), createMany } } }));
// Test stand-in for the real sign-in: the person comes from a header.
vi.mock('../lib/auth.middleware.js', () => {
  const read = (req: any, _res: any, next: any) => {
    const userId = req.headers['x-test-user'];
    if (userId) req.user = { userId, role: 'customer', email: 'x@example.invalid' };
    next();
  };
  return { authenticate: read, optionalAuthenticate: read };
});

import storyRoutes from './stories.js';

const app = express();
app.use(express.json());
app.use('/api/stories', storyRoutes);

const followersOf = (userId: string) => [
  { visibility: 'PUBLIC' },
  { authorId: userId },
  { author: { followers: { some: { followerId: userId } } } },
];

beforeEach(() => {
  vi.clearAllMocks();
  findMany.mockResolvedValue([]);
  findFirst.mockResolvedValue(null);
});

describe('stories for followers only', () => {
  it.each(['/api/stories/active', '/api/stories/user/anna'])('are left out of %s for a guest', async (path) => {
    await request(app).get(path);
    expect(findMany.mock.lastCall?.[0].where.visibility).toBe('PUBLIC');
  });

  it.each(['/api/stories/active', '/api/stories/user/anna'])('are listed on %s only for their author and followers', async (path) => {
    await request(app).get(path).set('x-test-user', 'eve');
    expect(findMany.mock.lastCall?.[0].where.OR).toEqual(followersOf('eve'));
  });

  it('answers as if a story did not exist when it is not for this person or has ended', async () => {
    const res = await request(app).get('/api/stories/s-1').set('x-test-user', 'eve');
    expect(res.status).toBe(404);
    expect(findFirst.mock.lastCall?.[0].where).toMatchObject({ id: 's-1', archivedAt: null, expiresAt: { gt: expect.any(Date) }, OR: followersOf('eve') });
    expect((await request(app).post('/api/stories/s-1/view').set('x-test-user', 'eve')).status).toBe(404);
  });

  it('counts a view once, also when it arrives twice at the same moment', async () => {
    findFirst.mockResolvedValue({ id: 's-1' });
    const res = await request(app).post('/api/stories/s-1/view').set('x-test-user', 'eve');
    expect(res.status).toBe(200);
    expect(createMany).toHaveBeenCalledWith({ data: [{ storyId: 's-1', userId: 'eve' }], skipDuplicates: true });
  });
});

describe('publishing a story', () => {
  const publish = (body: object) => request(app).post('/api/stories').set('x-test-user', 'eve').send(body);

  it.each(['javascript:alert(1)', 'https://elsewhere.example/a.png', '/uploads/file.pdf', '/uploads/../a.png', ''])('refuses %s as the photo or video', async (mediaUrl) => {
    expect((await publish({ mediaUrl })).status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  it('takes an uploaded video, for a day, as the person who is signed in', async () => {
    create.mockResolvedValue({ id: 's-9' });
    expect((await publish({ mediaUrl: '/uploads/ab-1.mp4', authorId: 'anna', visibility: 'FOLLOWERS_ONLY' })).status).toBe(201);
    const data = create.mock.lastCall?.[0].data;
    expect(data).toMatchObject({ authorId: 'eve', mediaType: 'video', visibility: 'FOLLOWERS_ONLY' });
    expect(data.expiresAt.getTime() - Date.now()).toBeGreaterThan(23.9 * 3600 * 1000);
    expect(data.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(24 * 3600 * 1000);
  });
});
