import { z } from 'zod';
import prisma from '../db.js';
import { comingEvents, dayOf, eventsSource, lastKeptDay, weekend } from './events.js';
import { readSection } from './source.js';

/**
 * Posts of the app itself, such as "5 free things this weekend". They hold only events of a source, and an
 * admin looks at them before anybody else does. The page writes the title in the language of the reader.
 * Kept as a news article of this category, which the news lists leave out.
 */
export const PICKS = 'picks';
export const PICK_TYPES = ['freeWeekend', 'freeWeek', 'closest'] as const;
export type PickType = (typeof PICK_TYPES)[number];
const MOST = 5;
const FEWEST = 2;
const DRAFT_CHOICE = 10;
const DAY = 24 * 3_600_000;

const pickedEvent = z.object({
  id: z.string(), title: z.string(), place: z.string(), at: z.object({ lat: z.number(), lng: z.number() }),
  kind: z.enum(['family', 'food', 'shows', 'arts', 'sports', 'other']), distanceKm: z.number(), free: z.boolean(),
  url: z.string().regex(/^https?:/).nullable(), start: z.string().datetime(), allDay: z.boolean(),
});
const pickBody = z.object({
  type: z.enum(PICK_TYPES),
  events: z.array(pickedEvent).max(DRAFT_CHOICE),
  source: z.object({ name: z.string(), url: z.string().regex(/^https?:/) }),
  updatedAt: z.string(),
});
export type PickBody = z.infer<typeof pickBody>;

export class PickError extends Error {
  constructor(readonly code: 'NOTHING_FOUND' | 'NOT_A_DRAFT' | 'WRONG_CHOICE') { super(code); }
}

const record = (resourceId: string, actorId: string, action: string) => prisma.auditLog.create({ data: { actorId, action, resourceType: 'explorePost', resourceId } });

function readBody(text: string): PickBody | null {
  try {
    return pickBody.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Null when too few events are still to come. */
function withoutPast(body: PickBody | null, now: Date): PickBody | null {
  const events = body?.events.filter((event) => dayOf(Date.parse(event.start)) >= dayOf(now.getTime())) ?? [];
  return body && events.length >= FEWEST ? { ...body, events } : null;
}

/** A draft with more events than the post will have, so that the admin can choose. */
export async function draftPick(type: PickType, now = Date.now()): Promise<{ id: string }> {
  const section = await readSection(eventsSource, now);
  const days = type === 'freeWeekend' ? weekend(now) : { last: lastKeptDay(now) };
  const events = comingEvents(section?.data ?? [], now, { ...days, freeOnly: type !== 'closest', shown: DRAFT_CHOICE, perPlace: 1 });
  if (!section || events.length < FEWEST) throw new PickError('NOTHING_FOUND');
  const body: PickBody = { type, events, source: section.source, updatedAt: section.updatedAt };
  return prisma.homeNewsArticle.create({
    data: { category: PICKS, title: type, body: JSON.stringify(body), isActive: false },
    select: { id: true },
  });
}

/** Drafts and posts that people still see, for the admin. */
export async function adminPicks(now = new Date()) {
  const rows = await prisma.homeNewsArticle.findMany({
    where: { category: PICKS, archivedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gte: now } }] },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  return rows.flatMap((row) => {
    const body = withoutPast(readBody(row.body), now);
    return body ? [{ id: row.id, published: row.isActive, publishedAt: row.publishedAt, ...body }] : [];
  });
}

/** Shows the chosen events to everybody, until the day of the last one is over. */
export async function publishPick(id: string, eventIds: string[], adminId: string, now = new Date()): Promise<void> {
  const draft = await prisma.homeNewsArticle.findFirst({ where: { id, category: PICKS, isActive: false, archivedAt: null } });
  const body = draft && withoutPast(readBody(draft.body), now);
  if (!body) throw new PickError('NOT_A_DRAFT');
  const events = body.events.filter((event) => eventIds.includes(event.id));
  if (events.length < FEWEST || events.length > MOST || events.length !== new Set(eventIds).size) throw new PickError('WRONG_CHOICE');
  const { count } = await prisma.homeNewsArticle.updateMany({
    where: { id, isActive: false, archivedAt: null },
    data: {
      body: JSON.stringify({ ...body, events }),
      isActive: true,
      publishedAt: now,
      expiresAt: new Date(Math.max(...events.map((event) => Date.parse(event.start))) + DAY),
    },
  });
  if (count !== 1) throw new PickError('NOT_A_DRAFT');
  await record(id, adminId, 'EXPLORE_POST_PUBLISHED');
}

export async function removePick(id: string, adminId: string): Promise<boolean> {
  const { count } = await prisma.homeNewsArticle.updateMany({ where: { id, category: PICKS, archivedAt: null }, data: { archivedAt: new Date(), isActive: false } });
  if (count === 1) await record(id, adminId, 'EXPLORE_POST_REMOVED');
  return count === 1;
}

/** Newest first, one of each type, with only the events that are not over. */
export async function publishedPicks(now = new Date()) {
  const rows = await prisma.homeNewsArticle.findMany({
    where: { category: PICKS, isActive: true, archivedAt: null, publishedAt: { lte: now }, expiresAt: { gte: now } },
    orderBy: { publishedAt: 'desc' },
    take: 20,
  });
  const seen = new Set<PickType>();
  return rows.flatMap((row) => {
    const body = withoutPast(readBody(row.body), now);
    if (!body || seen.has(body.type)) return [];
    seen.add(body.type);
    return [{ id: row.id, ...body, publishedAt: row.publishedAt!.toISOString() }];
  });
}
