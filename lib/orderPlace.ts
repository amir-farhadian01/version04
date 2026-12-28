import { searchPlace } from './placeSearch.js';

export type OrderPlace = { lat: number; lng: number } | 'not_found' | 'unavailable';

const POSTAL_CODE = /\b([A-Z]\d[A-Z])[ -]?(\d[A-Z]\d)\b/i;
const LONGEST_WAIT_MS = 9000;

/**
 * Where a request without a position is, so that only businesses nearby are asked. The postal code
 * goes first: it is near enough, and the street of the customer then stays with us.
 */
export async function findOrderPlace(address: string): Promise<OrderPlace> {
  const code = POSTAL_CODE.exec(address);
  const street = address.replace(POSTAL_CODE, '').replace(/[\s,]+$/, '').trim();
  const search = async (): Promise<OrderPlace> => {
    for (const text of [code && `${code[1]} ${code[2]}`.toUpperCase(), street]) {
      const place = text && text.length >= 3 ? await searchPlace(text.slice(0, 200)) : null;
      if (place) return { lat: place.lat, lng: place.lng };
    }
    return 'not_found';
  };
  let timer: NodeJS.Timeout | undefined;
  const tooLate = new Promise<OrderPlace>((resolve) => { timer = setTimeout(() => resolve('unavailable'), LONGEST_WAIT_MS); });
  try {
    return await Promise.race([search(), tooLate]);
  } catch (err) {
    console.error('[orders] place search failed', err instanceof Error ? err.message : err);
    return 'unavailable';
  } finally {
    clearTimeout(timer);
  }
}
