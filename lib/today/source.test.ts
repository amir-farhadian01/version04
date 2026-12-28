import { beforeEach, expect, it, vi } from 'vitest';

const kept = vi.hoisted(() => new Map<string, string>());
vi.mock('../redis.js', () => ({ getRedis: () => ({
  get: async (key: string) => kept.get(key) ?? null,
  set: async (key: string, value: string) => { kept.set(key, value); },
}) }));

import { distanceKm } from './area.js';
import { readSection } from './source.js';

const section = (data: number) => ({ data, source: { name: 'Test', url: 'https://example.invalid' }, updatedAt: '2026-12-28T12:00:00.000Z' });
const source = (read: () => Promise<ReturnType<typeof section> | null>) => ({ key: 'test', freshSeconds: 60, usableSeconds: 600, read });

beforeEach(() => { kept.clear(); vi.spyOn(console, 'error').mockImplementation(() => undefined); });

it('asks the source again only when the answer is old', async () => {
  const read = vi.fn(async () => section(1));
  await readSection(source(read), 0);
  expect((await readSection(source(read), 59_000))?.data).toBe(1);
  expect(read).toHaveBeenCalledTimes(1);
  // An old answer is shown at once, while the new one is on its way.
  read.mockResolvedValue(section(2));
  expect((await readSection(source(read), 61_000))?.data).toBe(1);
  await new Promise((resolve) => { setTimeout(resolve, 0); });
  expect((await readSection(source(read), 62_000))?.data).toBe(2);
  expect(read).toHaveBeenCalledTimes(2);
});

it('asks once for many visitors', async () => {
  const read = vi.fn(async () => section(1));
  await Promise.all([1, 2, 3].map(() => readSection(source(read), 0)));
  expect(read).toHaveBeenCalledTimes(1);
});

it('keeps the last true answer for a while when the source is silent, then shows nothing', async () => {
  await readSection(source(async () => section(1)), 0);
  const silent = async () => { throw new Error('silent'); };
  expect((await readSection(source(silent), 300_000))?.data).toBe(1);
  expect(await readSection(source(silent), 601_000)).toBeNull();
});

it('shows nothing, and waits before asking again, when the source never answered', async () => {
  const read = vi.fn(async () => { throw new Error('silent'); });
  expect(await readSection(source(read), 0)).toBeNull();
  expect(await readSection(source(read), 1000)).toBeNull();
  expect(read).toHaveBeenCalledTimes(1);
});

it('does not let a page wait for a slow source', async () => {
  vi.useFakeTimers();
  const answer = readSection(source(() => new Promise(() => undefined)), 0);
  await vi.advanceTimersByTimeAsync(4000);
  expect(await answer).toBeNull();
  vi.useRealTimers();
});

it('measures distance', () => {
  expect(distanceKm({ lat: 43.6532, lng: -79.3832 }, { lat: 43.6605, lng: -79.4655 })).toBeCloseTo(6.7, 0);
});
