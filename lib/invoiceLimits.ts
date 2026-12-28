import { z } from 'zod';

/** An invoice becomes a PDF while everybody waits, so its size has a limit. */
export const MOST_LINES = 100;
export const LONGEST_NOTE = 1000;
/** The money columns are 32-bit whole cents. */
export const MOST_CENTS = 2_000_000_000;

export const invoiceLinesSchema = z.array(z.object({
  description: z.string().min(1).max(300),
  quantity: z.number().int().positive(),
  unitPrice: z.number().int().min(0), // cents
})).min(1).max(MOST_LINES);

/** For the older invoice routes, which keep lines of any shape. */
export function invoiceTooLarge(lineItems: unknown, notes: unknown): boolean {
  if (typeof notes === 'string' && notes.length > LONGEST_NOTE) return true;
  if (lineItems === undefined) return false;
  return !Array.isArray(lineItems) || lineItems.length > MOST_LINES || JSON.stringify(lineItems).length > MOST_LINES * 500;
}
