/**
 * Bounded T5 checks for INTEGRATION-20261217. Run only against disposable local targets:
 *   REDIS_HOST=127.0.0.1 REDIS_PORT=<throwaway> DATABASE_URL=<127.0.0.1 cycle* db> npx tsx scripts/integrationT5.ts
 * It seeds and deletes its own data. Prints timings and pass/fail lines only.
 */
import { performance } from 'node:perf_hooks';
import bcrypt from 'bcrypt';
import prisma from '../lib/db.js';
import { getRedis, getReservedSlots, pingRedis, releaseSlot, reserveSlotAtomic } from '../lib/redis.js';
import type Redis from 'ioredis';

const results: string[] = [];
const record = (ok: boolean, line: string) => results.push(`${ok ? 'PASS' : 'FAIL'} ${line}`);

function assertDisposable() {
  const db = new URL(process.env.DATABASE_URL ?? '');
  const port = Number(process.env.REDIS_PORT ?? '6379');
  if (db.hostname !== '127.0.0.1' || !db.pathname.slice(1).startsWith('cycle') || [6379, 56379].includes(port)) {
    throw new Error('Refusing to run: targets are not the disposable ones');
  }
}

function stats(samples: number[]) {
  const s = [...samples].sort((a, b) => a - b);
  const at = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1);
  return `p50 ${at(0.5)}ms p95 ${at(0.95)}ms`;
}

async function redisChecks() {
  getRedis();
  if (!(await pingRedis())) throw new Error('throwaway Redis not reachable');
  const redis = getRedis() as Redis;
  const run = `t5${Date.now()}`;

  // 1. Capacity under concurrency: 50 different slots, daily cap 5.
  const capacity = await Promise.all(Array.from({ length: 50 }, (_, i) =>
    reserveSlotAtomic(`${run}-cap`, '2026-12-20', `staff:${String(i).padStart(2, '0')}:00`, 600, 5)));
  const won = capacity.filter((r) => r.success).length;
  record(won === 5, `capacity race: ${won}/50 reservations succeeded with cap 5 (expect 5)`);

  // 2. Same slot under concurrency: exactly one winner.
  const same = await Promise.all(Array.from({ length: 50 }, () =>
    reserveSlotAtomic(`${run}-same`, '2026-12-20', 'staff:09:00', 600, 100)));
  const sameWon = same.filter((r) => r.success).length;
  record(sameWon === 1, `same-slot race: ${sameWon}/50 succeeded (expect 1)`);

  // 3. Cost of the KEYS scan inside the Lua script as the keyspace grows.
  const timeReserve = async (label: string) => {
    const samples: number[] = [];
    for (let i = 0; i < 200; i += 1) {
      const t = performance.now();
      await reserveSlotAtomic(`${run}-lat-${label}-${i}`, '2026-12-20', 'staff:10:00', 60, 10);
      samples.push(performance.now() - t);
    }
    return stats(samples);
  };
  const small = await timeReserve('small');
  const filler = 200_000;
  for (let i = 0; i < filler; i += 10_000) {
    const pipe = redis.pipeline();
    for (let j = i; j < i + 10_000; j += 1) pipe.set(`filler:${run}:${j}`, '1', 'EX', 600);
    await pipe.exec();
  }
  const large = await timeReserve('large');
  results.push(`INFO reserveSlotAtomic latency: small keyspace ${small}; with ${filler} extra keys ${large}`);
  const p50 = (line: string) => Number(/p50 ([\d.]+)/.exec(line)?.[1]);
  record(p50(large) < 5, `reservation p50 stays under 5ms with ${filler} extra keys (${p50(large)}ms)`);

  // 4. Release frees capacity and the read path agrees with the index.
  await releaseSlot(`${run}-cap`, '2026-12-20', capacity.findIndex((r) => r.success) >= 0
    ? `staff:${String(capacity.findIndex((r) => r.success)).padStart(2, '0')}:00` : 'none');
  const afterRelease = await getReservedSlots(`${run}-cap`, '2026-12-20');
  const again = await reserveSlotAtomic(`${run}-cap`, '2026-12-20', 'staff:99:00', 600, 5);
  record(afterRelease.length === 4 && again.success, `release frees one place (${afterRelease.length} left, re-reserve ${again.success})`);

  // 5. Rollout window: reservations written before the index are still counted.
  await redis.set(`slot:${run}-legacy:2026-12-20:staff:11:00`, '1', 'EX', 600);
  process.env.REDIS_SLOT_LEGACY_SCAN_UNTIL = new Date(Date.now() + 60_000).toISOString();
  const legacySame = await reserveSlotAtomic(`${run}-legacy`, '2026-12-20', 'staff:11:00', 600, 5);
  const legacyCap = await reserveSlotAtomic(`${run}-legacy`, '2026-12-20', 'staff:12:00', 600, 1);
  const legacyRead = await getReservedSlots(`${run}-legacy`, '2026-12-20');
  delete process.env.REDIS_SLOT_LEGACY_SCAN_UNTIL;
  record(legacySame.code === 'SLOT_ALREADY_RESERVED' && legacyCap.code === 'CAPACITY_EXCEEDED' && legacyRead.includes('staff:11:00'),
    `rollout window counts pre-index reservations (${legacySame.code}, ${legacyCap.code}, read ${legacyRead.length})`);
  await redis.flushdb();
}

async function loginTiming() {
  const { default: express } = await import('express');
  const { default: request } = await import('supertest');
  const { default: authRoutes } = await import('../routes/auth.js');
  const app = express().use(express.json()).use('/api/auth', authRoutes);
  const email = `t5-${Date.now()}@example.invalid`;
  const user = await prisma.user.create({ data: {
    email, normalizedEmail: email, role: 'customer', status: 'active', onboardingInterests: [],
    password: await bcrypt.hash(crypto.randomUUID(), 12),
  } });
  try {
    // The auth limiter allows 10 requests a minute per IP, so keep the sample small.
    const sample = async (login: string, n = 4) => {
      const samples: number[] = [];
      for (let i = 0; i < n; i += 1) {
        const t = performance.now();
        const res = await request(app).post('/api/auth/login').send({ login, password: crypto.randomUUID() });
        if (res.status !== 401) throw new Error(`unexpected login status ${res.status}`);
        samples.push(performance.now() - t);
      }
      return samples;
    };
    await sample(email, 1); // warm-up, also builds the dummy hash
    const known = await sample(email);
    const unknown = await sample(`nobody-${email}`);
    const median = (s: number[]) => [...s].sort((a, b) => a - b)[Math.floor(s.length / 2)];
    const ratio = median(unknown) / median(known);
    record(ratio > 0.7 && ratio < 1.3, `login timing parity: wrong password ${stats(known)}, unknown account ${stats(unknown)} (ratio ${ratio.toFixed(2)})`);
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
  }
}

async function main() {
  assertDisposable();
  await redisChecks();
  await loginTiming();
  console.log(results.join('\n'));
  await prisma.$disconnect();
  process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
}

main().catch((err) => {
  console.error('T5 run failed:', err instanceof Error ? err.message : err);
  process.exit(2);
});
