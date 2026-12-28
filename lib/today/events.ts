import { z } from 'zod';
import { AREA, distanceKm, type Position } from './area.js';
import { jsonItems } from './jsonItems.js';
import { getSource, type Section, type Source } from './source.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const DAYS_KEPT = 9;
const FARTHEST_KM = 25;
/** For sorting: something tomorrow is as good as something today that is this much farther. */
const KM_PER_DAY = 8;
const PACKAGE = 'https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/package_show?id=festivals-events';
const FILE_HOST = 'https://ckan0.cf.opendata.inter.prod-toronto.ca/';

/** For the picture beside an event, and to choose from. The first that fits counts. */
const KINDS = [
  ['family', ['Family/Children']],
  ['food', ['Food/Culinary', "Farmers' Market"]],
  ['shows', ['Music', 'Live Performances', 'Theatre', 'Dance', 'Comedy', 'Film', 'Nightlife']],
  ['arts', ['Arts/Exhibits', 'Museum', 'History', 'Cultural', 'Artisan']],
  ['sports', ['Sports', 'Run/Walk']],
] as const;
export type EventKind = (typeof KINDS)[number][0] | 'other';

interface KeptEvent { title: string; place: string; at: Position; kind: EventKind; distanceKm: number; free: boolean; url: string | null; hours: number; times: { at: number; allDay: boolean }[] }
export interface CityEvent { id: string; title: string; place: string; at: Position; kind: EventKind; distanceKm: number; free: boolean; url: string | null; start: string; allDay: boolean }

const Raw = z.object({
  event_name: z.string().min(1),
  event_status: z.string().nullish(),
  event_website: z.string().nullish(),
  free_event: z.string().nullish(),
  event_category: z.array(z.string()).nullish().catch(null),
  event_dates: z.array(z.object({ date: z.number(), sdate: z.string() })),
  event_locations: z.array(z.object({ location_name: z.string().nullish(), location_address: z.string().nullish(), location_gps: z.string().nullish(), location_dates: z.string().nullish() })).min(1),
});

function firstOf(json: string | null | undefined): Record<string, unknown> {
  try {
    const list: unknown = JSON.parse(json ?? '');
    return Array.isArray(list) && list[0] && typeof list[0] === 'object' ? list[0] : {};
  } catch {
    return {};
  }
}

/** "05:00 PM" → 17 */
function clock(value: unknown): number | null {
  const match = /^(\d\d?):(\d\d) (AM|PM)$/i.exec(typeof value === 'string' ? value : '');
  return match ? (Number(match[1]) % 12) + (match[3].toUpperCase() === 'PM' ? 12 : 0) + Number(match[2]) / 60 : null;
}

function webLink(value: string | null | undefined): string | null {
  try {
    const url = new URL(value ?? '');
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function readEvent(raw: unknown, now: number): KeptEvent | null {
  const parsed = Raw.safeParse(raw);
  if (!parsed.success || (parsed.data.event_status && parsed.data.event_status !== 'Approved')) return null;
  const event = parsed.data;
  const times = event.event_dates
    .filter(({ date }) => date > now - DAY && date < now + DAYS_KEPT * DAY)
    .map(({ date, sdate }) => ({ at: date, allDay: !sdate.includes(' - ') }));
  if (times.length === 0) return null;
  const [location] = event.event_locations;
  const gps = firstOf(location.location_gps);
  const at = { lat: Number(gps.gps_lat || NaN), lng: Number(gps.gps_lng || NaN) };
  if (!Number.isFinite(at.lat) || !Number.isFinite(at.lng)) return null;
  const far = distanceKm(AREA.center, at);
  if (far > FARTHEST_KM) return null;
  const hours = firstOf(location.location_dates);
  const [from, to] = [clock(hours.starttime), clock(hours.endtime)];
  return {
    title: event.event_name.trim(),
    place: [location.location_name, location.location_address].filter(Boolean).join(', '),
    at,
    kind: KINDS.find(([, names]) => names.some((name) => event.event_category?.includes(name)))?.[0] ?? 'other',
    distanceKm: far,
    free: event.free_event === 'Yes',
    url: webLink(event.event_website),
    // The list gives the end only for the first day; three hours when it gives none. An end before the start is after midnight.
    hours: from == null || to == null || to === from ? 3 : (to - from + 24) % 24,
    times,
  };
}

export const lastKeptDay = (now = Date.now()) => dayOf(now + (DAYS_KEPT - 1) * DAY);
// Made once: making it is slow, and every visit needs it for every event.
const LOCAL_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' });
export const dayOf = (time: number) => LOCAL_DAY.format(time);

/** The Saturday and Sunday of this week as local days; on a Sunday, that Sunday. */
export function weekend(now = Date.now()): { first: string; last: string } {
  const daysToSunday = (7 - new Date(`${dayOf(now)}T12:00:00Z`).getUTCDay()) % 7;
  return { first: dayOf(now + Math.max(daysToSunday - 1, 0) * DAY), last: dayOf(now + daysToSunday * DAY) };
}

interface Wanted {
  /** Distances from here instead of from the centre. */
  from?: Position;
  /** Local days, both included. */
  first?: string;
  last?: string;
  shown?: number;
  /** One museum can have ten events a day. */
  perPlace?: number;
  freeOnly?: boolean;
}

/** What is still to come, nearest in time and place first. Without a last day: to the end of the next Sunday. */
export function comingEvents(events: KeptEvent[], now = Date.now(), { from, first = '', last = weekend(now).last, shown = 12, perPlace: most = 2, freeOnly = false }: Wanted = {}): CityEvent[] {
  const today = dayOf(now);
  const perPlace = new Map<string, number>();
  return events.flatMap((event) => {
    if (freeOnly && !event.free) return [];
    const far = from ? distanceKm(from, event.at) : event.distanceKm;
    const next = event.times
      .filter(({ at, allDay }) => (allDay ? dayOf(at) >= today : at + event.hours * HOUR > now) && dayOf(at) <= last && dayOf(at) >= first)
      .sort((a, b) => a.at - b.at)[0];
    if (!next) return [];
    const daysAway = Math.round((Date.parse(dayOf(next.at)) - Date.parse(today)) / DAY);
    return [{ order: far + daysAway * KM_PER_DAY, event: {
      id: `${event.title}|${event.place}@${next.at}`, title: event.title, place: event.place, at: event.at, kind: event.kind, distanceKm: far,
      free: event.free, url: event.url, start: new Date(next.at).toISOString(), allDay: next.allDay,
    } }];
  }).sort((a, b) => a.order - b.order).filter(({ event }) => {
    const count = (perPlace.get(event.place) ?? 0) + 1;
    perPlace.set(event.place, count);
    return count <= most;
  }).slice(0, shown).map(({ event }) => event);
}

/** The city lists an event once for every day it takes place. */
export function mergeEvent(events: Map<string, KeptEvent>, event: KeptEvent): void {
  const key = `${event.title}|${event.place}`;
  const known = events.get(key);
  if (!known) events.set(key, event);
  else known.times.push(...event.times.filter(({ at }) => !known.times.some((time) => time.at === at)));
}

async function readEvents(): Promise<Section<KeptEvent[]>> {
  const about = await (await getSource(PACKAGE)).json() as { result?: { resources?: { format?: string; url?: string; last_modified?: string }[] } };
  const file = about.result?.resources?.find((resource) => resource.format === 'JSON');
  if (!file?.url?.startsWith(FILE_HOST)) throw new Error('the event file moved');
  // More than 250 MB with every event since 2014: read piece by piece, once a day.
  const { body } = await getSource(file.url, 5 * 60_000);
  if (!body) throw new Error('the event file is empty');
  const now = Date.now();
  const events = new Map<string, KeptEvent>();
  for await (const raw of jsonItems(body as unknown as AsyncIterable<Uint8Array>)) {
    const event = readEvent(raw, now);
    if (event) mergeEvent(events, event);
  }
  const written = Date.parse(`${file.last_modified ?? ''}Z`);
  return {
    data: [...events.values()],
    source: { name: 'City of Toronto', url: 'https://open.toronto.ca/dataset/festivals-events/' },
    updatedAt: new Date(Number.isFinite(written) ? written : now).toISOString(),
  };
}

export const eventsSource: Source<KeptEvent[]> = { key: 'events:toronto:2', freshSeconds: 86_400, usableSeconds: 4 * 86_400, retrySeconds: 6 * 3600, read: readEvents };
