import prisma from '../db.js';
import { AREA, distanceKm, type Position } from './area.js';
import { comingEvents, eventsSource, lastKeptDay } from './events.js';
import { PICKS, publishedPicks } from './picks.js';
import { readSection } from './source.js';

/** Somebody farther away sees the distances from the centre. */
const FARTHEST_KM = 40;
const SHOWN = 80;
const PER_PLACE = 3;

/** What is on around a person in the next days, with the posts of the app. Full without any user, and everything has a source. */
export async function readExplore(position: Position | null, now = Date.now()) {
  const fromPerson = position !== null && distanceKm(AREA.center, position) <= FARTHEST_KM;
  const [section, picks, news] = await Promise.all([
    readSection(eventsSource, now),
    publishedPicks(new Date(now)),
    prisma.homeNewsArticle.findMany({
      where: { isActive: true, archivedAt: null, category: { not: PICKS }, publishedAt: { not: null, lte: new Date(now) }, OR: [{ expiresAt: null }, { expiresAt: { gte: new Date(now) } }] },
      orderBy: { publishedAt: 'desc' },
      take: 5,
      select: { id: true, title: true, summary: true, publishedAt: true },
    }),
  ]);
  const events = section ? comingEvents(section.data, now, { from: fromPerson ? position : undefined, last: lastKeptDay(now), shown: SHOWN, perPlace: PER_PLACE }) : [];
  return {
    area: { name: AREA.name },
    fromPerson,
    events: section && events.length > 0 ? { ...section, data: events } : null,
    picks: picks.map((pick) => (fromPerson ? { ...pick, events: pick.events.map((event) => ({ ...event, distanceKm: distanceKm(position, event.at) })) } : pick)),
    news,
  };
}
