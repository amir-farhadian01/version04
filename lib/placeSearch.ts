import rateLimit from 'express-rate-limit';
import type { AuthRequest } from './auth.middleware.js';
import { getRedis } from './redis.js';

/**
 * Looks up a place in Canada at OpenStreetMap (Nominatim). It is free, and asks for at most one
 * request each second and for answers to be kept, or it blocks the address of this server.
 */

export type FoundPlace = { lat: number; lng: number; label: string };

const KEEP_SECONDS = 30 * 24 * 60 * 60;
const KEEP_UNKNOWN_SECONDS = 60 * 60;
const GAP_MS = 1100;
const LONGEST_WAIT_MS = 5000;
let nextSlot = 0;

/** One person may not use up the requests of everybody. */
export const placeSearchLimiter = rateLimit({
  windowMs: 60_000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  keyGenerator: (req) => (req as AuthRequest).user!.userId,
  handler: (_req, res) => { res.status(429).json({ error: 'Too many tries. Please wait a minute.' }); },
});

/** Every request to OpenStreetMap waits here first. Throws when too many wait already. */
export async function waitForSlot(): Promise<void> {
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  if (slot - now > LONGEST_WAIT_MS) throw new Error('too many place searches at once');
  nextSlot = slot + GAP_MS;
  if (slot > now) await new Promise((resolve) => { setTimeout(resolve, slot - now); });
}

/** The best place for a postal code or an address, or null. Throws when the source does not answer. */
export async function searchPlace(text: string): Promise<FoundPlace | null> {
  const key = `geocode:search:${text.toLowerCase().replace(/\s+/g, ' ')}`;
  const kept = await getRedis().get(key).catch(() => null);
  if (kept) return JSON.parse(kept) as FoundPlace | null;

  await waitForSlot();
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', text);
  url.searchParams.set('format', 'json');
  url.searchParams.set('countrycodes', 'ca');
  url.searchParams.set('limit', '1');
  const answer = await fetch(url, { headers: { 'User-Agent': 'NeighborlyApp/1.0' }, signal: AbortSignal.timeout(8000) });
  if (!answer.ok) throw new Error(`place search answered ${answer.status}`);
  const [found] = (await answer.json()) as Array<{ lat: string; lon: string; display_name: string }>;
  const place = { lat: Number(found?.lat), lng: Number(found?.lon), label: found?.display_name ?? '' };
  if (!found || !Number.isFinite(place.lat) || !Number.isFinite(place.lng)) {
    await getRedis().set(key, 'null', 'EX', KEEP_UNKNOWN_SECONDS).catch(() => undefined);
    return null;
  }
  await getRedis().set(key, JSON.stringify(place), 'EX', KEEP_SECONDS).catch(() => undefined);
  return place;
}
