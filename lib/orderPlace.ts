import { searchPlace } from './placeSearch.js';

export type OrderPlace = { lat: number; lng: number } | 'not_found' | 'unavailable';

/** Longer text is no address, and is refused before anything reads it. */
export const LONGEST_ADDRESS = 300;
const POSTAL_CODE = /\b([A-Z]\d[A-Z])[\s-]{0,3}(\d[A-Z]\d)\b/i;
const PROVINCE = /(?:^|\s)(AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT|Alberta|British Columbia|Manitoba|New Brunswick|Newfoundland and Labrador|Nova Scotia|Ontario|Prince Edward Island|Qu[eé]bec|Saskatchewan)\.?$/i;
const LONGEST_WAIT_MS = 9000;

/**
 * "12 Main St, Unit 4, Toronto, ON" → "Toronto, ON". Empty when no city stands on its own: a province
 * alone would put the customer in the middle of it.
 */
function cityOf(address: string): string {
  const parts = address.replace(POSTAL_CODE, '').split(',').map((part) => part.trim()).filter((part) => part && !/^canada\.?$/i.test(part));
  const last = parts.pop() ?? '';
  const province = PROVINCE.exec(last)?.[1];
  const rest = province ? last.replace(PROVINCE, '').trim() : last;
  // Without a comma before it, the text still holds the street.
  const city = parts.length > 0 && rest ? rest : parts.length > 1 ? parts.pop()! : '';
  if (!city || /[\p{N}@]/u.test(city)) return '';
  return province ? `${city}, ${province}` : city;
}

/** What is searched for an address: its postal code, then its city. */
export function placeQueries(address: string): string[] {
  const text = address.slice(0, LONGEST_ADDRESS);
  const code = POSTAL_CODE.exec(text);
  return [code ? `${code[1]} ${code[2]}`.toUpperCase() : '', cityOf(text)].filter((query) => query.length >= 3);
}

/**
 * Where a request without a position is, so that only businesses nearby are asked. A postal code or
 * a city is near enough for that, so the street stays with us.
 */
export async function findOrderPlace(address: string): Promise<OrderPlace> {
  const text = address.slice(0, LONGEST_ADDRESS);
  const code = POSTAL_CODE.exec(text);
  const search = async (): Promise<OrderPlace> => {
    for (const query of placeQueries(text)) {
      const place = await searchPlace(query);
      if (place) return { lat: place.lat, lng: place.lng };
    }
    // A postal code the source does not know is no mistake of the customer.
    return code ? 'unavailable' : 'not_found';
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
