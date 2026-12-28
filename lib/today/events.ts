import { z } from 'zod';
import { AREA, distanceKm } from './area.js';
import { jsonItems } from './jsonItems.js';
import { getSource, type Section, type Source } from './source.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const DAYS_KEPT = 9;
const FARTHEST_KM = 25;
const SHOWN = 12;
/** One museum can have ten events a day. */
const PER_PLACE = 2;
/** For sorting: something tomorrow is as good as something today that is this much farther. */
const KM_PER_DAY = 8;
const PACKAGE = 'https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/package_show?id=festivals-events';
const FILE_HOST = 'https://ckan0.cf.opendata.inter.prod-toronto.ca/';

interface KeptEvent { title: string; place: string; distanceKm: number; free: boolean; url: string | null; hours: number; times: { at: number; allDay: boolean }[] }
export interface CityEvent { id: string; title: string; place: string; distanceKm: number; free: boolean; url: string | null; start: string; allDay: boolean }

const Raw = z.object({
  event_name: z.string().min(1),
  event_status: z.string().nullish(),
  event_website: z.string().nullish(),
  free_event: z.string().nullish(),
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
    distanceKm: far,
    free: event.free_event === 'Yes',
    url: webLink(event.event_website),
    // The list gives the end only for the first day; three hours when it gives none. An end before the start is after midnight.
    hours: from == null || to == null || to === from ? 3 : (to - from + 24) % 24,
    times,
  };
}

const dayOf = (time: number) => new Date(time).toLocaleDateString('en-CA', { timeZone: 'America/Toronto' });

/** What is still to come, from today to the end of the next Sunday, nearest in time and place first. */
export function comingEvents(events: KeptEvent[], now = Date.now()): CityEvent[] {
  const today = dayOf(now);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  const last = dayOf(now + ((7 - weekday) % 7) * DAY);
  const perPlace = new Map<string, number>();
  return events.flatMap((event) => {
    const next = event.times
      .filter(({ at, allDay }) => (allDay ? dayOf(at) >= today : at + event.hours * HOUR > now) && dayOf(at) <= last)
      .sort((a, b) => a.at - b.at)[0];
    if (!next) return [];
    const daysAway = Math.round((Date.parse(dayOf(next.at)) - Date.parse(today)) / DAY);
    return [{ order: event.distanceKm + daysAway * KM_PER_DAY, event: {
      id: `${event.title}@${next.at}`, title: event.title, place: event.place, distanceKm: event.distanceKm,
      free: event.free, url: event.url, start: new Date(next.at).toISOString(), allDay: next.allDay,
    } }];
  }).sort((a, b) => a.order - b.order).filter(({ event }) => {
    const count = (perPlace.get(event.place) ?? 0) + 1;
    perPlace.set(event.place, count);
    return count <= PER_PLACE;
  }).slice(0, SHOWN).map(({ event }) => event);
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

export const eventsSource: Source<KeptEvent[]> = { key: 'events:toronto', freshSeconds: 86_400, usableSeconds: 4 * 86_400, retrySeconds: 6 * 3600, read: readEvents };
