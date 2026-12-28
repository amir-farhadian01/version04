/**
 * What the app takes of a job, as the owner of a business reads it. Nothing is charged with it: there is no
 * payment in the app yet. Amir decided: about 10% of the first job of a customer the app brought, much less
 * of later jobs of that customer, little or nothing of the business's own customers.
 */
export const FIRST_JOB_RATE = 0.1;

/** Fee and share of a price in dollars. Together they are always the whole price. */
export function splitPrice(price: number): { fee: number; share: number } {
  const cents = Math.round(price * 100);
  const fee = Math.round(cents * FIRST_JOB_RATE);
  return { fee: fee / 100, share: (cents - fee) / 100 };
}
