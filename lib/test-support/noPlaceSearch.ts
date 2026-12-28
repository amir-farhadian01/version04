import { vi } from 'vitest';

/** Tests never ask OpenStreetMap where an address is. A test of the search itself undoes this. */
vi.mock('../orderPlace.js', () => ({ findOrderPlace: vi.fn(async () => 'unavailable') }));
