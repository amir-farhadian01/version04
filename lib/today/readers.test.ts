// @vitest-environment node
import { expect, it } from 'vitest';
import { comingEvents, mergeEvent, readEvent, weekend } from './events.js';
import { parseGas } from './gas.js';
import { jsonItems } from './jsonItems.js';
import { placesNear } from './places.js';
import { parseWeather, weatherSource } from './weather.js';

const both = (value: unknown) => ({ en: value, fr: value });
const NOW = Date.parse('2026-12-28T19:10:00Z');

const part = (period: string, icon: number, text: string, temp: number) => ({
  period: { value: both(period) }, abbreviatedForecast: { icon: { value: icon }, textSummary: both(text) }, temperatures: { temperature: [{ value: both(temp) }] },
});
const weather = (written = '2026-12-28T16:00:00Z') => ({ properties: {
  currentConditions: { timestamp: both('2026-12-28T19:00:00Z'), iconCode: { format: 'gif' }, temperature: { value: both(1.1) }, station: { value: both('King City North') } },
  forecastGroup: { timestamp: both(written), forecasts: [part('Monday', 0, 'Sunny', 5), part('Monday night', 31, 'A few clouds', -2), part('Tuesday', 16, 'Chance of flurries', 1)] },
  warnings: [
    { type: both('warning'), description: { en: 'SNOWFALL WARNING', fr: 'AVERTISSEMENT DE NEIGE' }, expiryTime: both('2026-12-29T06:00:00Z'), url: both('https://weather.gc.ca/x') },
    { type: both('ended'), description: both('WIND WARNING ENDED'), expiryTime: both('2026-12-29T06:00:00Z'), url: both('https://weather.gc.ca/y') },
    { type: both('statement'), description: both('OLD STATEMENT'), expiryTime: both('2026-12-10T06:00:00Z'), url: both('https://weather.gc.ca/z') },
  ],
} });

it('reads the weather without inventing a sky the station does not measure', () => {
  const { data, updatedAt } = parseWeather(weather(), NOW);
  expect(data).toMatchObject({ tempC: 1.1, sky: null, station: 'King City North' });
  expect(data.forecast).toEqual([
    { date: '2026-12-28', night: false, sky: 'sunny', chance: false, tempC: 5 },
    { date: '2026-12-28', night: true, sky: 'clear', chance: false, tempC: -2 },
    { date: '2026-12-29', night: false, sky: 'snow', chance: true, tempC: 1 },
  ]);
  expect(data.warnings.map((warning) => warning.fr)).toEqual(['AVERTISSEMENT DE NEIGE']);
  expect(updatedAt).toBe('2026-12-28T19:00:00.000Z');
});

it('keeps the date of the night after midnight', () => {
  expect(parseWeather(weather('2026-12-29T05:30:00Z'), NOW).data.forecast[0].date).toBe('2026-12-28');
});

it('refuses an old measurement', () => {
  expect(() => parseWeather(weather(), NOW + 5 * 3_600_000)).toThrow(/old/);
});

const GAS = `Date,Ottawa,Toronto West/Ouest,Toronto East/Est,Fuel Type
2026-12-14,138.2,145.7,145.0,Regular Unleaded Gasoline
2026-12-21,141.1,145.8,148.2,Regular Unleaded Gasoline
2026-12-21,141.1,175.8,178.2,Premium Gasoline
,,,,`;

it('takes the newest price of regular gas', () => {
  expect(parseGas(GAS, NOW).data).toEqual({ centsPerLitre: 147, weekOf: '2026-12-21' });
  expect(() => parseGas(GAS, NOW + 30 * 86_400_000)).toThrow();
  expect(() => parseGas(GAS.replace('Toronto East/Est', 'Elsewhere'), NOW)).toThrow(/columns/);
});

const event = (name: string, dates: [string, string][], over: Record<string, unknown> = {}, place: Record<string, unknown> = {}) => ({
  event_name: name, event_status: 'Approved', free_event: 'Yes', event_website: 'https://example.com/',
  event_dates: dates.map(([date, sdate]) => ({ date: Date.parse(date), sdate })),
  event_locations: [{ location_name: 'Museum', location_address: '1 Yonge St', location_gps: '[{"gps_lat":43.76,"gps_lng":"-79.41"}]', location_dates: '[{"starttime":"08:00 AM","endtime":"06:00 PM"}]', ...place }],
  ...over,
});
const MORNING: [string, string] = ['2026-12-28T13:00:00Z', 'Dec 28, 2026 - 8 a.m.'];
const read = (...raw: unknown[]) => raw.flatMap((one) => readEvent(one, NOW) ?? []);

it('shows an event until it ends, and only when it is near', () => {
  const events = read(event('Exhibit', [MORNING]), event('Far', [MORNING], {}, { location_gps: '[{"gps_lat":43.2,"gps_lng":-79.8}]' }), event('No place', [MORNING], {}, { location_gps: '' }), event('Refused', [MORNING], { event_status: 'Rejected' }));
  expect(comingEvents(events, NOW).map(({ title }) => title)).toEqual(['Exhibit']);
  expect(comingEvents(events, Date.parse('2026-12-28T23:30:00Z'))).toEqual([]);
});

it('covers the days up to Sunday, and lists a repeated event once', () => {
  const merged = new Map();
  for (const one of read(event('Market', [['2027-01-02T10:00:00Z', 'Jan 02, 2027 - 5 a.m.']]), event('Market', [['2027-01-03T10:00:00Z', 'Jan 03, 2027 - 5 a.m.']]), event('Next week', [['2027-01-04T15:00:00Z', 'Jan 04, 2027 - 10 a.m.']]), event('Lights', [['2026-12-28T05:00:00Z', 'Dec 28, 2026']]))) mergeEvent(merged, one);
  expect(comingEvents([...merged.values()], NOW)).toMatchObject([{ title: 'Lights', allDay: true }, { title: 'Market', start: '2027-01-02T10:00:00.000Z' }]);
});

it('stops showing a kept measurement and warning when they are out of date', () => {
  const section = parseWeather(weather(), NOW);
  expect(weatherSource.stillTrue!(section, NOW + 3 * 3_600_000)?.data.warnings).toHaveLength(1);
  expect(weatherSource.stillTrue!(section, NOW + 5 * 3_600_000)).toBeNull();
  const late = { ...section, updatedAt: '2026-12-29T05:00:00Z' };
  expect(weatherSource.stillTrue!(late, Date.parse('2026-12-29T06:30:00Z'))?.data.warnings).toEqual([]);
});

it('shows no more than two events of one place', () => {
  const events = ['One', 'Two', 'Three'].flatMap((title) => read(event(title, [MORNING])));
  expect(comingEvents(events, Date.parse('2026-12-28T05:30:00Z'))).toHaveLength(2);
});

it('measures from the person, keeps to the days and the free ones that were asked for, and knows the kind', () => {
  const events = read(
    event('Paid', [MORNING], { free_event: 'No', event_category: ['Family/Children'] }),
    event('Concert', [['2027-01-02T23:00:00Z', 'Jan 02, 2027 - 6 p.m.']], { event_category: ['Cultural', 'Music'] }),
  );
  expect(comingEvents(events, NOW, { from: { lat: 43.76, lng: -79.41 } }).map(({ title, kind, distanceKm }) => [title, kind, distanceKm])).toEqual([['Paid', 'family', 0], ['Concert', 'shows', 0]]);
  expect(comingEvents(events, NOW, { freeOnly: true }).map(({ title }) => title)).toEqual(['Concert']);
  expect(comingEvents(events, NOW, { first: '2027-01-02', last: '2027-01-03' }).map(({ title }) => title)).toEqual(['Concert']);
  expect(read(event('Odd', [MORNING], { event_category: 'x' }))[0].kind).toBe('other');
});

it('knows the weekend, also in the middle of it', () => {
  expect(weekend(NOW)).toEqual({ first: '2027-01-02', last: '2027-01-03' });
  expect(weekend(Date.parse('2027-01-02T15:00:00Z'))).toEqual({ first: '2027-01-02', last: '2027-01-03' });
  expect(weekend(Date.parse('2027-01-03T15:00:00Z'))).toEqual({ first: '2027-01-03', last: '2027-01-03' });
});

it('tells two events with the same name and hour apart', () => {
  const events = read(event('Storytime', [MORNING]), event('Storytime', [MORNING], {}, { location_name: 'Library' }));
  expect(new Set(comingEvents(events, NOW).map(({ id }) => id)).size).toBe(2);
});

it('drops a link that is no web address', () => {
  expect(read(event('Bad', [MORNING], { event_website: 'javascript:alert(1)' }))[0].url).toBeNull();
});

it('reads a list piece by piece, wherever the pieces are cut', async () => {
  const items = [{ a: 'x]}"\\', b: [1, { c: 'é' }] }, { a: '\\"{' }];
  const bytes = new TextEncoder().encode(JSON.stringify({ value: items }));
  for (const size of [1, 7, 1000]) {
    const chunks = async function* () { for (let i = 0; i < bytes.length; i += size) yield bytes.slice(i, i + size); };
    const found: unknown[] = [];
    for await (const item of jsonItems(chunks())) found.push(item);
    expect(found).toEqual(items);
  }
  const cut = async function* () { yield bytes.slice(0, 30); };
  await expect((async () => { for await (const item of jsonItems(cut())) expect(item).toBeDefined(); })()).rejects.toThrow();
});

it('sorts places from the person, or from the centre when the person is elsewhere', () => {
  const south = placesNear({ lat: 43.8447, lng: -79.3795 });
  expect(south.fromPerson).toBe(true);
  expect(south.data.food[0].distanceKm).toBeLessThan(1);
  expect(placesNear({ lat: 45.42, lng: -75.69 })).toEqual(placesNear(null));
  expect(placesNear(null).data.groceries.length).toBeGreaterThan(3);
});
