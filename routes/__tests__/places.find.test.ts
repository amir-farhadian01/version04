// @vitest-environment node
import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { signAccessToken } from '../../lib/jwt.js';

vi.mock('../../lib/db.js', () => ({ default: { user: { findUnique: vi.fn(async () => ({ id: 'u1', role: 'customer', status: 'active' })) } } }));
vi.hoisted(() => { process.env.JWT_SECRET = 'places-find-test-secret-only'; process.env.JWT_REFRESH_SECRET = 'places-find-test-refresh-only'; });
const kept = vi.hoisted(() => new Map<string, string>());
vi.mock('../../lib/redis.js', () => ({ getRedis: () => ({
  get: async (key: string) => kept.get(key) ?? null,
  set: async (key: string, value: string) => { kept.set(key, value); },
}) }));
const { default: placesRoutes } = await import('../places.js');

const app = express().use('/api/places', placesRoutes);
const find = (q: string) => request(app).get('/api/places/find').query({ q })
  .set('Authorization', `Bearer ${signAccessToken({ userId: 'u1', role: 'customer', email: 'synthetic@example.invalid' })}`);
const answer = (body: unknown, status = 200) => {
  const fetchMock = vi.fn(async (_url: URL) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};
afterEach(() => { vi.unstubAllGlobals(); kept.clear(); });

describe('GET /api/places/find', () => {
  it('returns the place of a postal code, in Canada only', async () => {
    const fetchMock = answer([{ lat: '43.65', lon: '-79.46', display_name: 'M6P, Toronto' }]);
    const res = await find(' M6P 1A1 ');
    expect(res.body).toEqual({ lat: 43.65, lng: -79.46, label: 'M6P, Toronto' });
    const url = fetchMock.mock.calls[0]![0];
    expect([url.searchParams.get('q'), url.searchParams.get('countrycodes')]).toEqual(['M6P 1A1', 'ca']);
    // The same question again is answered from memory.
    expect((await find('m6p  1a1')).body.label).toBe('M6P, Toronto');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('remembers for a while that a place is unknown', async () => {
    const fetchMock = answer([]);
    expect([(await find('X9X 9X9')).status, (await find('X9X 9X9')).status]).toEqual([404, 404]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('says so when nothing is found, the text is too short, or the source does not answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    answer([]);
    expect((await find('nowhere at all')).status).toBe(404);
    expect((await find('M6')).status).toBe(400);
    answer({}, 500);
    expect((await find('M6P 1A1')).status).toBe(503);
  });
  it('needs a signed-in person', async () => {
    expect((await request(app).get('/api/places/find?q=M6P1A1')).status).toBe(401);
  });
});
