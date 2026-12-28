import { getRedis } from '../redis.js';

export interface Section<T> {
  data: T;
  source: { name: string; url: string };
  /** When the source says its facts are from, or else when we read them. */
  updatedAt: string;
}

export interface Source<T> {
  key: string;
  /** How long an answer is used before the source is asked again. */
  freshSeconds: number;
  /** How old an answer may get while the source is silent. After that the section disappears. */
  usableSeconds: number;
  read: () => Promise<Section<T> | null>;
  /** How long to leave a source alone after it failed. */
  retrySeconds?: number;
  /** Takes out of a kept answer what is no longer true. */
  stillTrue?: (section: Section<T>, now: number) => Section<T> | null;
}

interface Kept<T> { at: number; section: Section<T> | null }

const RETRY_SECONDS = 300;
/** A page does not wait longer than this for a source; the answer is there for the next visit. */
const PAGE_WAIT_MS = 4000;
const running = new Map<string, Promise<unknown>>();
// Also here, so that a silent Redis does not send every visit to the sources. Redis is for after a restart.
const memory = new Map<string, Kept<unknown>>();
const pausedUntil = new Map<string, number>();

async function ask<T>(source: Source<T>, key: string, now: number): Promise<Section<T> | null> {
  try {
    const section = await source.read();
    memory.set(key, { at: now, section });
    await getRedis().set(key, JSON.stringify({ at: now, section }), 'EX', source.usableSeconds).catch(() => undefined);
    return section;
  } catch (err) {
    console.error(`[today] ${source.key} did not answer`, err instanceof Error ? err.message : err);
    pausedUntil.set(key, now + (source.retrySeconds ?? RETRY_SECONDS) * 1000);
    return null;
  } finally {
    running.delete(key);
  }
}

/**
 * One section of the home page. Null when there is nothing true to show: the page hides it then, and
 * never fills it with invented values.
 */
export async function readSection<T>(source: Source<T>, now = Date.now()): Promise<Section<T> | null> {
  const key = `today:${source.key}`;
  if (!memory.has(key)) {
    const text = await getRedis().get(key).catch(() => null);
    if (text && !memory.has(key)) memory.set(key, JSON.parse(text) as Kept<T>);
  }
  const kept = memory.get(key) as Kept<T> | undefined;
  const section = kept?.section ? (source.stillTrue ? source.stillTrue(kept.section, now) : kept.section) : null;
  const age = kept ? (now - kept.at) / 1000 : Infinity;
  if (kept && age < source.freshSeconds) return section;
  const usable = age < source.usableSeconds ? section : null;

  let reading = running.get(key) as Promise<Section<T> | null> | undefined;
  if (!reading) {
    if (now < (pausedUntil.get(key) ?? 0)) return usable;
    // Many visitors at one moment ask the source once.
    reading = ask(source, key, now);
    running.set(key, reading);
  }
  if (usable) return usable;
  let timer: NodeJS.Timeout | undefined;
  const tooLate = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), PAGE_WAIT_MS); });
  return Promise.race([reading, tooLate]).finally(() => clearTimeout(timer));
}

export async function getSource(url: string, waitMs = 10_000): Promise<Response> {
  const answer = await fetch(url, { headers: { 'User-Agent': 'NeighborlyApp/1.0' }, signal: AbortSignal.timeout(waitMs) });
  if (!answer.ok) throw new Error(`answered ${answer.status}`);
  return answer;
}
