import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.unmock('../orderPlace.js');
const searchPlace = vi.hoisted(() => vi.fn());
vi.mock('../placeSearch.js', () => ({ searchPlace }));
const { findOrderPlace } = await import('../orderPlace.js');

const place = { lat: 43.65, lng: -79.46, label: 'M6P, Toronto' };
beforeEach(() => { searchPlace.mockReset(); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

it('asks for the postal code only, and never the street, when the code is known', async () => {
  searchPlace.mockResolvedValue(place);
  expect(await findOrderPlace('100 High Park Ave, Toronto, ON m6p2s2')).toEqual({ lat: 43.65, lng: -79.46 });
  expect(searchPlace.mock.calls).toEqual([['M6P 2S2']]);
});

it.each([
  ['405-100 High Park Ave, Toronto, ON M6P 2S2', ['M6P 2S2', 'Toronto, ON']],
  ['12 Main St, Toronto ON M5V  1A1', ['M5V 1A1', 'Toronto, ON']],
  ['100 High Park Ave, Unit 12, Toronto, ON, Canada', ['Toronto, ON']],
  ['Unit 5, Main Street, Jane Doe, Toronto', ['Toronto']],
  ['1 rue Principale, Québec, QC', ['Québec, QC']],
])('asks for the code, then only for the city: %s', async (address, asked) => {
  searchPlace.mockImplementation(async (text: string) => (/\d/.test(text) ? null : place));
  expect(await findOrderPlace(address)).toEqual({ lat: 43.65, lng: -79.46 });
  expect(searchPlace.mock.calls.map(([text]) => text)).toEqual(asked);
});

it.each(['123 Main St', '123 Main St Toronto', '123 Main St Toronto, Ontario', '123 Main St Toronto, ON, Canada', '1 Main St, ۴۱۶۵۵۵۰۱۰۰'])(
  'asks nobody when there is no city to read: %s', async (address) => {
    expect(await findOrderPlace(address)).toBe('not_found');
    expect(searchPlace).not.toHaveBeenCalled();
  });

it('does not blame the customer for a postal code the source does not know', async () => {
  searchPlace.mockResolvedValue(null);
  expect(await findOrderPlace('123 Main St Toronto ON M5V 1A1')).toBe('unavailable');
});

it('reads a very long text quickly', async () => {
  searchPlace.mockResolvedValue(null);
  const start = Date.now();
  await findOrderPlace(`a${' ,'.repeat(500_000)}b`);
  expect(Date.now() - start).toBeLessThan(500);
});

it('tells an unknown address from a source that does not answer', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  searchPlace.mockResolvedValue(null);
  expect(await findOrderPlace('1 Synthetic St, Nowhere')).toBe('not_found');
  searchPlace.mockRejectedValue(new Error('down'));
  expect(await findOrderPlace('1 Synthetic St, Nowhere')).toBe('unavailable');
  vi.useFakeTimers();
  searchPlace.mockReturnValue(new Promise(() => {}));
  const slow = findOrderPlace('1 Synthetic St, Nowhere');
  await vi.advanceTimersByTimeAsync(9000);
  expect(await slow).toBe('unavailable');
});
