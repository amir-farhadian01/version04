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

it('asks for the street when the code is missing or unknown', async () => {
  searchPlace.mockResolvedValueOnce(null).mockResolvedValue(place);
  expect(await findOrderPlace('100 High Park Ave, Toronto, ON M6P 2S2')).toEqual({ lat: 43.65, lng: -79.46 });
  expect(await findOrderPlace('100 High Park Ave, Toronto')).toEqual({ lat: 43.65, lng: -79.46 });
  expect(searchPlace.mock.calls.map(([text]) => text)).toEqual(['M6P 2S2', '100 High Park Ave, Toronto, ON', '100 High Park Ave, Toronto']);
});

it('tells an unknown address from a source that does not answer', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  searchPlace.mockResolvedValue(null);
  expect(await findOrderPlace('nowhere at all')).toBe('not_found');
  searchPlace.mockRejectedValue(new Error('down'));
  expect(await findOrderPlace('nowhere at all')).toBe('unavailable');
  vi.useFakeTimers();
  searchPlace.mockReturnValue(new Promise(() => {}));
  const slow = findOrderPlace('nowhere at all');
  await vi.advanceTimersByTimeAsync(9000);
  expect(await slow).toBe('unavailable');
});
