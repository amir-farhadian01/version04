// ---------------------------------------------------------------------------
// JWT Token Blacklist
// Invalidates access tokens after logout by storing them in Redis (with
// in-memory fallback) until their natural expiry.
//
// LIVE-LOGOUT-001 (R1): a Redis set/get failure must not silently discard this
// process's revocation, and a revocation written to healthy Redis must SURVIVE
// a later outage in this process. Every blacklistToken call therefore mirrors
// the revocation into the existing lib/cache.ts TTL fallback BEFORE the Redis
// write, so the logged-out token stays denied until its natural expiry in
// both outage directions. The read path never requires Redis when a valid
// process-local revocation exists.
//
// Reclamation: cache.ts only deletes expired keys when they are read, so this
// module opportunistically reclaims its OWN expired prefix keys during new
// writes — throttled (min 60s between sweeps) and bounded (max 64 keys
// examined per sweep), using the existing cache keys()/get() API only. No
// global cache changes, no per-token timers.
//
// NOTE: the process-local fallback is NOT cross-worker durable. Revocations
// are visible only to the process that recorded them (until Redis recovers
// and the token's TTL elapses); real multi-process readiness still requires
// a healthy shared store.
//
// Keys are always hashed (SHA-256 suffix); raw tokens are never stored or
// logged. Every fallback entry carries the token's TTL and is expired/
// reclaimed as above — no timers, no unbounded growth.
// ---------------------------------------------------------------------------
import { createHash } from 'crypto';
import { getRedis } from './redis.js';
import { getRedis as getMemoryCache } from './cache.js';

const PREFIX = 'token_blacklist:';
const RECLAIM_INTERVAL_MS = 60_000; // min interval between reclamation sweeps
const RECLAIM_MAX_KEYS = 64; // max keys examined per sweep (bounded work)
let lastReclaimAt = 0;

/**
 * Opportunistically reclaim this module's expired fallback keys.
 * cache.ts deletes an entry only when it is read after expiry, so expired
 * blacklist keys would otherwise linger in the shared fallback store. Sweeps
 * are throttled and bounded, restricted to the module's own hashed prefix,
 * and use the existing cache API (keys/get) — no timers, no global edits.
 * A non-expired entry read here is returned untouched and stays cached.
 */
async function reclaimExpiredKeys(): Promise<void> {
  const now = Date.now();
  if (now - lastReclaimAt < RECLAIM_INTERVAL_MS) return;
  lastReclaimAt = now;
  try {
    const mem = getMemoryCache();
    const keys = await mem.keys(PREFIX + '*');
    for (const key of keys.slice(0, RECLAIM_MAX_KEYS)) {
      // get() deletes the entry iff expired; non-expired entries are
      // returned as-is and remain cached.
      await mem.get(key);
    }
  } catch {
    // Reclamation is best-effort; never fail a revocation write over it.
  }
}

/**
 * Derive a deterministic key from a JWT string.
 * Uses the last 40 characters of a SHA-256 hash to keep keys short.
 */
function tokenKey(token: string): string {
  return PREFIX + createHash('sha256').update(token).digest('hex').slice(-40);
}

/**
 * Add a token to the blacklist.
 * @param token  The raw JWT access token.
 * @param ttlSeconds  How long the token should remain blacklisted (seconds).
 */
export async function blacklistToken(token: string, ttlSeconds: number): Promise<void> {
  const key = tokenKey(token);

  // Mirror the revocation into the process-local TTL fallback FIRST, before
  // the Redis write: this process must keep denying the token until its TTL
  // even if Redis goes offline after a successful logout write (or while the
  // write itself fails).
  await getMemoryCache().set(key, '1', 'EX', ttlSeconds);

  const r = getRedis();

  try {
    if ('set' in r && typeof r.set === 'function') {
      await r.set(key, '1', 'EX', ttlSeconds);
    }
  } catch {
    // Redis unavailable or rejected the write — the mirror above already
    // keeps this process's revocation alive until TTL.
    console.warn('[tokenBlacklist] Redis unavailable; revocation kept in process-local fallback');
  }

  // Opportunistic, bounded reclamation of this module's expired fallback keys.
  await reclaimExpiredKeys();
}

/**
 * Check whether a token has been blacklisted.
 */
export async function isTokenBlacklisted(token: string): Promise<boolean> {
  const key = tokenKey(token);

  // Check the process-local TTL fallback first: it holds revocations recorded
  // while Redis was unavailable, including across a Redis recovery.
  try {
    if ((await getMemoryCache().get(key)) === '1') {
      return true;
    }
  } catch {
    // ignore memory errors
  }

  const r = getRedis();

  try {
    if ('get' in r && typeof r.get === 'function') {
      const val = await r.get(key);
      return val === '1';
    }
  } catch {
    // Redis unavailable — the process-local result above stands.
  }

  return false;
}

/**
 * Remove a token from the blacklist (e.g. if a session is restored).
 */
export async function removeFromBlacklist(token: string): Promise<void> {
  const key = tokenKey(token);

  // Clear the process-local fallback copy as well, so a removal is honored
  // even if the revocation was recorded while Redis was down.
  try {
    await getMemoryCache().del(key);
  } catch {
    // ignore
  }

  const r = getRedis();

  try {
    if ('del' in r && typeof r.del === 'function') {
      await r.del(key);
    }
  } catch {
    // ignore
  }
}