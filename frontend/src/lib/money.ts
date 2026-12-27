/** Orders, packages and contracts come from the server in dollars. Payments and invoices are in cents: divide those first. */
export function formatDollars(amount: number): string {
  return `${amount < 0 ? '-' : ''}$${Math.abs(amount).toFixed(2)}`
}
