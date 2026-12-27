type Price = { finalPrice: number; currency?: string };
type AgreedPrice = { agreedPrice: number | null; agreedCurrency: string | null };

/** For a query that names its fields: what `agreedPackage` needs from the order. */
export const AGREED_PRICE_SELECT = { agreedPrice: true, agreedCurrency: true } as const;

export class PriceChangedError extends Error {}

export class ContractPriceError extends Error {}

export const CONTRACT_PRICE_RESPONSE = {
  code: 'CONTRACT_PRICE_CHANGED',
  error: 'The price in this contract is not the price of the booking. The business has to write a new version.',
} as const;

export const PRICE_CHANGED_RESPONSE = {
  code: 'PRICE_CHANGED',
  error: 'The price changed in the meantime. Look at the new price and choose again.',
} as const;

/**
 * What to save on the order when the customer confirms the booking. `seen` is the price that was
 * on the screen of the customer; an older app does not send it. It is only compared, never saved.
 */
export function agreeOnPrice(pkg: { finalPrice: number; currency: string }, seen: { price?: unknown; currency?: unknown } = {}): AgreedPrice {
  if (seen.price !== undefined && seen.price !== pkg.finalPrice) throw new PriceChangedError();
  if (seen.currency !== undefined && seen.currency !== pkg.currency) throw new PriceChangedError();
  return { agreedPrice: pkg.finalPrice, agreedCurrency: pkg.currency };
}

/** The package of a booking at the price the customer agreed to; before that, at the price of today. */
export function agreedPackage<P extends Price>(order: AgreedPrice & { matchedPackage: P | null }): P | null {
  return order.matchedPackage && atAgreedPrice(order, order.matchedPackage);
}

/** The total of a custom bundle, which has several packages. Items in more than one currency have no total. */
export function bundlePrice(items: { totalPriceCents: number; packageSnapshot: unknown }[]): { finalPrice: number; currency: string } | null {
  const currencies = new Set(items.map(({ packageSnapshot }) => (packageSnapshot as { currency?: string } | null)?.currency ?? 'CAD'));
  const [currency] = currencies;
  if (!currency || currencies.size !== 1) return null;
  return { finalPrice: items.reduce((sum, item) => sum + item.totalPriceCents, 0) / 100, currency };
}

/** A contract does not change the price of its booking. An order without a package names its own price. */
export function assertContractPrice(
  order: AgreedPrice & { matchedPackage: { finalPrice: number; currency: string } | null },
  version: { amount: number | null; currency: string | null },
): void {
  const pkg = agreedPackage(order);
  if (pkg && (version.amount !== pkg.finalPrice || version.currency !== pkg.currency)) throw new ContractPriceError();
}

/** The package of an invitation. Only the package that was booked has an agreed price. */
export function invitedPackage<P extends Price & { id: string }>(order: AgreedPrice & { matchedPackageId: string | null }, pkg: P): P {
  return order.matchedPackageId === pkg.id ? atAgreedPrice(order, pkg) : pkg;
}

function atAgreedPrice<P extends Price>(order: AgreedPrice, pkg: P): P {
  if (order.agreedPrice == null) return pkg;
  return { ...pkg, finalPrice: order.agreedPrice, ...(pkg.currency && order.agreedCurrency ? { currency: order.agreedCurrency } : {}) };
}
