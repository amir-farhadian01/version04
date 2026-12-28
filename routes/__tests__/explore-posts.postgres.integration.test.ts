// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import crypto from 'crypto';
import express from 'express';
import request from 'supertest';
import prisma from '../../lib/db.js';
import { signAccessToken } from '../../lib/jwt.js';
import { readSection } from '../../lib/today/source.js';
import adminHomeContentRoutes from '../adminHomeContent.js';
import adminPicksRoutes from '../adminPicks.js';
import homeContentRoutes from '../homeContent.js';
import homeTodayRoutes from '../homeToday.js';

vi.mock('../../lib/today/source.js', async (original) => ({ ...(await original<object>()), readSection: vi.fn() }));

// Opt-in, like orders.persistence: a disposable loopback database named cycle* only.
const isolatedTarget = (() => {
  try {
    const target = new URL(process.env.DATABASE_URL ?? '');
    return target.hostname === '127.0.0.1' && target.pathname.slice(1).startsWith('cycle');
  } catch {
    return false;
  }
})();
const describePostgres = process.env.RUN_POSTGRES_ORDER_SELECTION === '1' && isolatedTarget ? describe : describe.skip;

const app = express();
app.use(express.json());
app.use('/api/home', homeTodayRoutes);
app.use('/api/home', homeContentRoutes);
app.use('/api/admin/home', adminHomeContentRoutes);
app.use('/api/admin/explore-posts', adminPicksRoutes);

const soon = Date.now() + 2 * 3_600_000;
const event = (title: string, free = true, lat = 43.76) => ({ title, place: `${title} Hall`, at: { lat, lng: -79.41 }, kind: 'family', distanceKm: 13, free, url: 'https://example.com/', hours: 3, times: [{ at: soon, allDay: false }] });
const events = { data: [...['One', 'Two', 'Three', 'Four', 'Five', 'Six'].map((title) => event(title)), event('Paid', false, 43.87)], source: { name: 'City', url: 'https://example.com/list' }, updatedAt: new Date().toISOString() };

describePostgres('Explore and the posts of the app (PostgreSQL, opt-in disposable target only)', () => {
  const made: string[] = [];
  const people: Record<string, string> = {};
  const as = (role: 'customer' | 'support' | 'platform_admin', method: 'get' | 'post' | 'put' | 'delete', url: string, body?: object) =>
    request(app)[method](`/api/${url}`).set('Authorization', `Bearer ${signAccessToken({ userId: people[role]!, role, email: 'x@example.invalid' })}`).send(body);
  const explore = async (position = {}) => (await request(app).post('/api/home/explore').send(position).expect(200)).body.data;
  const draft = async (type = 'freeWeek') => {
    const { id } = (await as('platform_admin', 'post', 'admin/explore-posts', { type }).expect(201)).body.data;
    made.push(id);
    const list = (await as('platform_admin', 'get', 'admin/explore-posts').expect(200)).body.data as { id: string; published: boolean; events: { id: string; title: string }[] }[];
    return list.find((post) => post.id === id)!;
  };

  beforeAll(async () => {
    vi.mocked(readSection).mockResolvedValue(events as never);
    await prisma.homeNewsArticle.updateMany({ where: { category: 'picks' }, data: { archivedAt: new Date(), isActive: false } });
    for (const role of ['customer', 'support', 'platform_admin'] as const) {
      const id = crypto.randomUUID();
      people[role] = id;
      await prisma.user.create({ data: { id, email: `${id}@example.invalid`, normalizedEmail: `${id}@example.invalid`, password: 'synthetic', role, isVerified: true, status: 'active', onboardingInterests: [] } });
    }
  });
  afterAll(async () => {
    await prisma.homeNewsArticle.deleteMany({ where: { id: { in: made } } });
    await prisma.$disconnect();
  });

  it('is full without a user, with a source, and measured from the person', async () => {
    const near = await explore({ lat: 43.76, lng: -79.41 });
    expect(near).toMatchObject({ fromPerson: true, events: { source: events.source } });
    expect(near.events.data).toHaveLength(7);
    expect(near.events.data[0].distanceKm).toBe(0);
    expect(await explore({ lat: 45.42, lng: -75.69 })).toMatchObject({ fromPerson: false });
    expect(await explore({ lat: 'x' })).toMatchObject({ fromPerson: false });
  });

  it('shows a post only after an admin looked at it and chose, and never as an article to read', async () => {
    const post = await draft();
    expect(post).toMatchObject({ published: false });
    expect(post.events.map(({ title }) => title)).not.toContain('Paid');
    expect((await explore()).picks).toEqual([]);

    const ids = post.events.map(({ id }) => id);
    for (const wrong of [ids, ids.slice(0, 1), [ids[0], 'unknown'], [ids[0], ids[0]]]) {
      expect((await as('platform_admin', 'post', `admin/explore-posts/${post.id}/publish`, { eventIds: wrong }).expect(409)).body.code).toBe('WRONG_CHOICE');
    }
    await as('platform_admin', 'post', `admin/explore-posts/${post.id}/publish`, { eventIds: ids.slice(0, 5) }).expect(200);
    await as('platform_admin', 'post', `admin/explore-posts/${post.id}/publish`, { eventIds: ids.slice(0, 3) }).expect(409);

    const [seen] = (await explore()).picks;
    expect(seen).toMatchObject({ id: post.id, type: 'freeWeek', source: events.source });
    expect(seen.events).toHaveLength(5);
    expect(JSON.stringify((await request(app).get('/api/home/news?category=picks&pageSize=50').expect(200)).body)).not.toContain(post.id);
    await request(app).get(`/api/home/news/${post.id}`).expect(404);
    expect(JSON.stringify((await as('platform_admin', 'get', 'admin/home/news?pageSize=100').expect(200)).body)).not.toContain(post.id);

    // Support may edit articles, but not what an admin checked.
    await as('support', 'put', `admin/home/news/${post.id}`, { body: '{}' }).expect(404);
    await as('support', 'delete', `admin/home/news/${post.id}`).expect(404);
    await as('platform_admin', 'delete', `admin/explore-posts/${post.id}`).expect(200);
    expect((await prisma.auditLog.findMany({ where: { resourceId: post.id } })).map(({ action }) => action).sort()).toEqual(['EXPLORE_POST_PUBLISHED', 'EXPLORE_POST_REMOVED']);
    expect((await explore()).picks).toEqual([]);
    await as('platform_admin', 'delete', `admin/explore-posts/${post.id}`).expect(404);
  });

  it('leaves out of a draft what is over', async () => {
    const { id } = await draft();
    const row = await prisma.homeNewsArticle.findUniqueOrThrow({ where: { id } });
    const body = JSON.parse(row.body);
    body.events[0].start = '2026-01-01T12:00:00.000Z';
    await prisma.homeNewsArticle.update({ where: { id }, data: { body: JSON.stringify(body) } });
    const list = (await as('platform_admin', 'get', 'admin/explore-posts').expect(200)).body.data as { id: string; events: object[] }[];
    expect(list.find((post) => post.id === id)!.events).toHaveLength(body.events.length - 1);
    await as('platform_admin', 'delete', `admin/explore-posts/${id}`).expect(200);
  });

  it('invents nothing when the list is silent', async () => {
    vi.mocked(readSection).mockResolvedValue(null);
    expect((await explore()).events).toBeNull();
    expect((await as('platform_admin', 'post', 'admin/explore-posts', { type: 'closest' }).expect(409)).body.code).toBe('NOTHING_FOUND');
    vi.mocked(readSection).mockResolvedValue(events as never);
  });

  it('is only for admins who publish', async () => {
    await request(app).get('/api/admin/explore-posts').expect(401);
    for (const role of ['customer', 'support'] as const) await as(role, 'post', 'admin/explore-posts', { type: 'closest' }).expect(403);
    await as('platform_admin', 'post', 'admin/explore-posts', { type: 'other' }).expect(400);
  });
});
