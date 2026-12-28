import { readFileSync } from 'node:fs';
import { AREA, distanceKm, type Position } from './area.js';
import type { Section } from './source.js';

const KINDS = ['food', 'coffee', 'groceries'] as const;
export type PlaceKind = (typeof KINDS)[number];
interface KnownPlace { id: string; kind: PlaceKind; name: string; address: string; lat: number; lng: number }
export type Place = Omit<KnownPlace, 'kind'> & { distanceKm: number };

const SHOWN = 6;
/** Somebody farther away sees the places around the centre: the list covers only Richmond Hill. */
const FARTHEST_KM = 12;
// Written by scripts/build-places.py
const file = JSON.parse(readFileSync(new URL('./places/richmond-hill.json', import.meta.url), 'utf8')) as { release: string; places: KnownPlace[] };

export function placesNear(position: Position | null): Section<Record<PlaceKind, Place[]>> & { fromPerson: boolean } {
  const fromPerson = position !== null && distanceKm(AREA.center, position) <= FARTHEST_KM;
  const from = fromPerson ? position : AREA.center;
  const near = (kind: PlaceKind) => file.places
    .filter((place) => place.kind === kind)
    .map(({ kind: _kind, ...place }) => ({ ...place, distanceKm: distanceKm(from, place) }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, SHOWN);
  return {
    data: { food: near('food'), coffee: near('coffee'), groceries: near('groceries') },
    fromPerson,
    source: { name: 'Overture Maps Foundation', url: 'https://docs.overturemaps.org/attribution/' },
    updatedAt: `${file.release.slice(0, 10)}T17:00:00.000Z`,
  };
}
