export interface Position { lat: number; lng: number }

/** The first place the app opens in. A second one needs its own weather code, places file and event range. */
export const AREA = {
  name: 'Richmond Hill',
  /** Yonge Street in the old village. */
  center: { lat: 43.8771, lng: -79.4389 },
  /** Environment Canada's code for the city. */
  weatherId: 'on-59',
} as const;

export function distanceKm(a: Position, b: Position): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(h)) * 10) / 10;
}
