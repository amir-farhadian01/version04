import { OrderKind, OrderStatus, type Prisma } from '@prisma/client';

/**
 * A business receives the contact details of a customer only after the customer picked it.
 * Before that it sees the first name, the area and what the job needs.
 * Every answer to a business that holds data of a customer goes through this file.
 */

const PICKED_STATUSES: readonly OrderStatus[] = [
  OrderStatus.contracted,
  OrderStatus.paid,
  OrderStatus.in_progress,
  OrderStatus.completed,
  OrderStatus.disputed,
  OrderStatus.closed,
];

type PickableOrder = {
  status: OrderStatus;
  orderKind?: OrderKind | null;
  jobRecord?: object | null;
};

/**
 * True when the customer picked the business this order is matched to; the caller checks that
 * it is the business that asks. A match (`matched`) still waits for the customer. A custom
 * bundle names its business from the start. A cancelled order was a booking when it has a job.
 */
export function customerPickedBusiness(order: PickableOrder): boolean {
  if (order.status === OrderStatus.cancelled) return Boolean(order.jobRecord);
  return order.orderKind === OrderKind.custom_bundle || PICKED_STATUSES.includes(order.status);
}

/** The same rule as a filter: orders whose customer picked this workspace. */
export function pickedWorkspaceWhere(workspaceId: string): Prisma.OrderWhereInput {
  return {
    matchedWorkspaceId: workspaceId,
    OR: [
      { status: { in: [...PICKED_STATUSES] } },
      { status: OrderStatus.cancelled, jobRecord: { isNot: null } },
      { orderKind: OrderKind.custom_bundle, status: { not: OrderStatus.cancelled } },
    ],
  };
}

const COUNTRY = /^(canada|ca)$/i;
const POSTAL_CODE = /\b[a-z]\d[a-z][\s-]?\d[a-z]\d\b/gi;
const STREET_NAME =
  /(^(rue|avenue|av|boulevard|boul|chemin|ch|route|place|allée|montée|rang)\.?\s)|(\s(street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd|way|court|ct|crescent|cres|place|pl|circle|cir|highway|hwy|parkway|pkwy|terrace|trail|square|sq|grove|gardens|mews)\.?(\s(n|s|e|w|ne|nw|se|sw|north|south|east|west))?$)/i;

/** City and province of an address written by hand. Empty when they cannot be told from the street, as in a script that is not Latin. */
export function areaOfAddress(address: string | null | undefined): string {
  const parts = (address ?? '')
    .split(/[,،，、\n]/)
    .slice(1) // The first part is the street, also when it has no number.
    .map((part) => part.replace(POSTAL_CODE, '').trim())
    .filter((part) => part && !/[^\p{Script=Latin}\p{M}\s.'’-]/u.test(part) && !UNIT.test(part) && !STREET_NAME.test(part) && !COUNTRY.test(part));
  return parts.slice(-2).join(', ');
}

// The first part is not tried again inside a long word: a text of a customer can be very long.
const EMAIL = /(?<![\w.%+-])[\w.%+-]+@[\w-]+(\.[\w-]+)+/g;
const PHONE = /(?<![\w/.-])(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?![\w-])/g;
/** Other ways to write a number: another country, wider separators or smaller groups. Dates and lists of prices stay. */
const OTHER_PHONE =
  /(?<![\w/-])(?:\+\d(?:[\s().-]{0,3}\d){8,14}|\(?\d{3}\)?[\s./-]{1,3}\d{3}[\s./-]{1,3}(?:\d{4}|\d{2}[\s./-]{1,3}\d{2}))(?!\w)/g;
const UNIT = /^(apt|apartment|unit|suite|floor|appartement|bureau|app)\b/i;
const HIDDEN = '•••';

/** A number with every digit apart: `4 1 6 5 5 5 0 1 4 2`. */
const SPACED_PHONE = /(?<!\d)\d(?:[\s.-]{1,3}\d){9,14}(?!\d)/g;
/** A street that is written in another way than in the order: `12 Main St`, `12 rue Sainte-Catherine`. */
const STREET_IN_TEXT = [
  /(?<![\w.])\d{1,6}[a-z]?\s+(?!(?:min|hour|day|week|month|year|km|kilomet)\p{L}*\s)(?:(?!(?:a|an|the|my|our|your|in|on|at|to|of|for|from|by|near|with|and|or|is|are)\s)\p{L}[\p{L}'.-]*\s+){1,3}(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd|crescent|cres|court|ct|highway|hwy|parkway|pkwy|terrace)(?![\p{L}\d])(?:\.?\s(?:n|s|e|w|north|south|east|west)(?![\p{L}\d]))?/giu,
  /(?<![\w.])\d{1,6}[a-z]?,?\s+(?:rue|avenue|av|boulevard|boul|chemin|allée)\.?\s+(?:(?:de|du|des|la|le|les)\s+)*[\p{L}'-]+/giu,
];

/** Persian, Arabic and Hindi digits as 0 to 9. The length stays the same, so a place in one text is the same in the other. */
function withPlainDigits(text: string): string {
  return text.replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) & 0xf)).replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966));
}

/** Hides every place where a rule fits; the digits of the rest stay as they were written. */
function hideMatches(text: string, rules: readonly RegExp[]): string {
  let shown = text;
  for (const rule of rules) {
    const plain = withPlainDigits(shown);
    let next = '';
    let end = 0;
    for (const match of plain.matchAll(rule)) {
      next += shown.slice(end, match.index) + HIDDEN;
      end = match.index + match[0].length;
    }
    shown = next + shown.slice(end);
  }
  return shown;
}

/** Free text of the customer, without an email, a phone number or the address of the order. */
export function hideInText(text: string, address: string | null | undefined): string {
  let shown = hideMatches(text, [EMAIL, PHONE, OTHER_PHONE, SPACED_PHONE, POSTAL_CODE]);
  const parts = (address ?? '').split(/[,\n]/).map((part) => part.trim());
  const streets = parts.filter((part, index) => index === 0 || /\d/.test(part) || STREET_NAME.test(part));
  for (const known of [address?.trim() ?? '', ...streets]) {
    if (known.length < 5) continue;
    const literal = known.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    shown = shown.replace(new RegExp(literal, 'gi'), HIDDEN);
  }
  return hideMatches(shown, STREET_IN_TEXT);
}

const CONTACT_FIELD = /^(your |the |customer |client )?name$|\bcontact\b|^contact_|\bcell(ular|phone)?\b|\btel\b|^(lat|lng|lon|latitude|longitude)$|phone|mobile|e-?mail|courriel|téléphone|address|adresse|postal|street|surname|last.?name|full.?name/i;

/** Questions of the form that ask for contact details, by their type or their label. */
function contactFieldIds(schema: unknown): Set<string> {
  const fields = (schema as { fields?: unknown } | null)?.fields;
  if (!Array.isArray(fields)) return new Set();
  return new Set(
    (fields as Array<{ id?: unknown; type?: unknown; label?: unknown }>)
      .filter((field) => field?.type === 'address' || CONTACT_FIELD.test(String(field?.label ?? '')))
      .map((field) => String(field.id)),
  );
}

function hideInAnswers(value: unknown, address: string | null | undefined, hiddenIds: Set<string>): unknown {
  if (typeof value === 'string') return hideInText(value, address);
  if (typeof value === 'number') return Math.abs(value) >= 1e9 ? HIDDEN : value;
  if (Array.isArray(value)) return value.map((item) => hideInAnswers(item, address, hiddenIds));
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !hiddenIds.has(key) && !CONTACT_FIELD.test(key))
      .map(([key, item]) => [key, hideInAnswers(item, address, hiddenIds)]),
  );
}

type OrderWithPlace = {
  address?: string | null;
  description?: string | null;
  answers?: unknown;
  schemaSnapshot?: unknown;
};

/**
 * A request in the customer's own words, in any language. No rule finds a street in all of them, so an admin
 * writes what the business may read. Only the server writes this, in `schemaSnapshot`.
 */
export type WrittenSnapshot = { written: true; job: string | null; text?: string; area?: string };
export function writtenSnapshot(schemaSnapshot: unknown): WrittenSnapshot | null {
  return (schemaSnapshot as WrittenSnapshot | null)?.written === true ? (schemaSnapshot as WrittenSnapshot) : null;
}

/** What a business may see of an order before the customer picked it. Other fields stay as they are. */
export function hideContactInOrder<T extends OrderWithPlace>(order: T): T {
  const { address } = order;
  const written = writtenSnapshot(order.schemaSnapshot);
  const has = (key: string) => key in order;
  return {
    ...order,
    ...(has('address') ? { address: written ? written.area ?? '' : areaOfAddress(address) } : {}),
    ...(has('locationLat') ? { locationLat: null } : {}),
    ...(has('locationLng') ? { locationLng: null } : {}),
    // With the id the profile and the reviews of the customer could be opened.
    ...(has('customerId') ? { customerId: null } : {}),
    // It names the business that the customer chose first.
    ...(has('customerPicks') ? { customerPicks: null } : {}),
    ...(typeof order.description === 'string' ? { description: hideInText(written ? written.text ?? '' : order.description, address) } : {}),
    ...(typeof (order as { cancelReason?: unknown }).cancelReason === 'string'
      ? { cancelReason: hideInText((order as { cancelReason?: string }).cancelReason!, address) }
      : {}),
    ...(has('answers')
      ? { answers: hideInAnswers(order.answers, address, contactFieldIds(order.schemaSnapshot)) }
      : {}),
  };
}

type CustomerName = {
  displayName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
};

function firstNameOf(customer: CustomerName): string {
  const first = (customer.firstName?.trim() || customer.displayName?.trim() || '').split(/\s+/)[0]!;
  return !first || /[@\d._]/.test(first) ? 'Customer' : first;
}

/** The customer as a business may see it: everything after the choice, the first name before it. */
export function customerForBusiness<T extends CustomerName>(customer: T, picked: boolean): T {
  if (picked) return customer;
  const first = firstNameOf(customer);
  const hidden = Object.fromEntries(Object.keys(customer).map((key) => [key, null]));
  return { ...hidden, displayName: first, firstName: first } as unknown as T;
}

/** The name in lists and totals of a business. */
export function customerNameForBusiness(customer: CustomerName, picked: boolean): string {
  if (!picked) return firstNameOf(customer);
  const full = `${customer.firstName ?? ''} ${customer.lastName ?? ''}`.trim();
  return customer.displayName?.trim() || full || 'Unknown';
}
