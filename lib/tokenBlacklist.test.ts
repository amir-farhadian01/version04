// ---------------------------------------------------------------------------
// tokenBlacklist regression suite (LIVE-LOGOUT-001, manager review R1)
//
// Exercises the REAL lib/cache.ts memory fallback; only ./redis.js is mocked.
// Covers both outage directions (write-fails, and write-succeeds-then-outage),
// recovery, removal on both stores, deterministic TTL expiry via fake time,
// and bounded prefix-only reclamation of expired fallback keys on new writes.
// ---------------------------------------------------------------------------
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'crypto';

type RedisLike = {
  set: (key: string, value: string, ...rest: unknown[]) => Promise<unknown>;
  get: (key: string) => Promise<string | null>;
  del: (key: string) => Promise<number>;
};

const redisState = vi.hoisted(() => ({ client: null as unknown }));

vi.mock('./redis.js', () => ({
  getRedis: () => redisState.client,
}));

import { blacklistToken, isTokenBlacklisted, removeFromBlacklist } from './tokenBlacklist.js';
import { getRedis as getMemoryCache } from './cache.js';

const PREFIX = 'token_blacklist:';
const keyFor = (token: string) =>
  PREFIX + createHash('sha256').update(token).digest('hex').slice(-40);

function healthyRedis() {
  const calls: Array<[string, string, ...unknown[]]> = [];
  const store = new Map<string, string>();
  return {
    calls,
    store,
    set: async (key: string, value: string, ...rest: unknown[]) => {
      calls.push([key, value, ...rest]);
      store.set(key, value);
      return 'OK';
    },
    get: async (key: string) => store.get(key) ?? null,
    del: async (key: string) => (store.delete(key) ? 1 : 0),
  };
}

function failingRedis(): RedisLike {
  const fail = async () => {
    throw new Error('Redis unavailable (test)');
  };
  return { set: fail, get: fail, del: fail };
}

// Distinct fake-time bases, far apart, so the module-level reclamation
// throttle (60s) behaves identically in any test execution order.
const BASE = 3_000_000_000_000;
let testIndex = 0;
let base = 0;
let warnSpy: ReturnType<typeof vi.spyOn> | null = null;

let tokenCounter = 0;
const freshToken = () => `synthetic-token-${testIndex}-${tokenCounter++}`;

beforeEach(() => {
  testIndex += 1;
  redisState.client = null;
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.useFakeTimers();
  base = BASE + testIndex * 10_000_000; // ~2.8h apart per test
  vi.setSystemTime(base);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('tokenBlacklist — logout revocation during Redis outage (LIVE-LOGOUT-001)', () => {
  it('healthy Redis path: stores hashed key with EX TTL, mirrors locally, denies token', async () => {
    const redis = healthyRedis();
    redisState.client = redis;
    const token = freshToken();

    await blacklistToken(token, 900);

    const key = keyFor(token);
    expect(redis.calls[0][0]).toBe(key); // hashed, no raw token
    expect(redis.calls[0][1]).toBe('1');
    expect(redis.calls[0].slice(2)).toEqual(['EX', 900]); // TTL preserved
    expect(await isTokenBlacklisted(token)).toBe(true);
    // Process-local mirror exists alongside the healthy Redis copy.
    expect(await getMemoryCache().keys(PREFIX + '*')).toContain(key);
    expect(redis.calls[0][0]).not.toContain(token);
    expect(warnSpy!.mock.calls.join('\n')).not.toContain(token);
  });

  it('TRANSITION: successful Redis write then outage still denies until TTL', async () => {
    const redis = healthyRedis();
    redisState.client = redis;
    const token = freshToken();

    await blacklistToken(token, 900);
    expect(await isTokenBlacklisted(token)).toBe(true);

    redisState.client = failingRedis(); // outage begins AFTER the successful write
    expect(await isTokenBlacklisted(token)).toBe(true);

    vi.setSystemTime(base + 60_000); // well before the 900s TTL elapses
    expect(await isTokenBlacklisted(token)).toBe(true);

    redisState.client = redis; // Redis recovers — revocation must persist
    expect(await isTokenBlacklisted(token)).toBe(true);
  });

  it('outage write path: Redis set/get rejection keeps revocation via mirror', async () => {
    redisState.client = failingRedis();
    const token = freshToken();

    await blacklistToken(token, 900);

    expect(await getMemoryCache().keys(PREFIX + '*')).toContain(keyFor(token));
    expect(await isTokenBlacklisted(token)).toBe(true);
    expect(warnSpy!.mock.calls.join('\n')).not.toContain(token);
  });

  it('unrevoked token is not denied', async () => {
    redisState.client = healthyRedis();
    expect(await isTokenBlacklisted(freshToken())).toBe(false);
  });

  it('removeFromBlacklist clears both stores (healthy then failing Redis)', async () => {
    const redis = healthyRedis();
    redisState.client = redis;
    const token = freshToken();

    await blacklistToken(token, 900);
    await removeFromBlacklist(token);
    expect(await isTokenBlacklisted(token)).toBe(false);
    expect(redis.store.size).toBe(0);
    expect(await getMemoryCache().keys(PREFIX + '*')).not.toContain(keyFor(token));

    redisState.client = failingRedis(); // removal honored while Redis is down too
    const token2 = freshToken();
    await blacklistToken(token2, 900);
    await removeFromBlacklist(token2);
    expect(await isTokenBlacklisted(token2)).toBe(false);
  });

  it('fallback mirror expires after TTL (deterministic fake time, no sleeps)', async () => {
    redisState.client = failingRedis();
    const token = freshToken();

    await blacklistToken(token, 30);
    expect(await isTokenBlacklisted(token)).toBe(true);

    vi.setSystemTime(base + 31_000); // past the 30s TTL
    expect(await isTokenBlacklisted(token)).toBe(false);
    expect(await getMemoryCache().keys(PREFIX + '*')).not.toContain(keyFor(token));
  });

  it('reclaims expired fallback keys on later writes (bounded, prefix-only)', async () => {
    redisState.client = failingRedis();
    const mem = getMemoryCache();
    await mem.set('other:namespace:key', '1', 'EX', 900); // foreign key must be untouched

    const expired = freshToken();
    await blacklistToken(expired, 10); // write #1
    const kept1 = freshToken();
    await blacklistToken(kept1, 900); // write #2, same sweep window

    vi.setSystemTime(base + 5_000); // expired (10s) but throttle (60s) not elapsed
    const kept2 = freshToken();
    await blacklistToken(kept2, 900); // write #3 — cache.ts alone never sweeps
    expect(await mem.keys(PREFIX + '*')).toContain(keyFor(expired));

    vi.setSystemTime(base + 61_000); // throttle elapsed → next write reclaims
    const trigger = freshToken();
    await blacklistToken(trigger, 900); // write #4

    const keys = await mem.keys(PREFIX + '*');
    expect(keys).not.toContain(keyFor(expired)); // expired entry reclaimed
    expect(keys).toContain(keyFor(kept1)); // non-expired retained
    expect(keys).toContain(keyFor(kept2));
    expect(keys).toContain(keyFor(trigger));
    expect(await mem.keys('other:*')).toContain('other:namespace:key'); // prefix-only
  });
});
