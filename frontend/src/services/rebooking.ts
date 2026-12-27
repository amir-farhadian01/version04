import api from '../lib/api.js';
import type { OrderDraft } from './orderDraft.js';

type Price = { price: number; currency: string };

/** What a new request from an earlier order starts with (`GET /orders/:id/rebooking`). */
export interface Rebooking {
  originalOrderId: string;
  serviceCatalogId: string;
  serviceName: string;
  description: string;
  address: string;
  answers: Record<string, unknown>;
  photos: { url: string; fileName?: string; mimeType?: string; sizeBytes?: number; fieldId?: string }[];
  /** The business of the earlier order; without a package it cannot be booked now. */
  business: { name: string; askedFirst: boolean; package: (Price & { name: string }) | null } | null;
  /** The lowest price of today for this service, from any business. */
  lowestPrice: Price | null;
}

export const getRebooking = (orderId: string) =>
  api.get<Rebooking>(`/orders/${orderId}/rebooking`).then(({ data }) => data);

/** A draft that starts at the questions. The time is left open: it has to be chosen again. */
export function rebookingDraft(rebooking: Rebooking): OrderDraft {
  const answers = Object.fromEntries(
    Object.entries(rebooking.answers)
      .filter(([, value]) => ['string', 'number', 'boolean'].includes(typeof value))
      .map(([id, value]) => [id, String(value)]),
  );
  return {
    ...answers,
    serviceId: rebooking.serviceCatalogId,
    serviceCatalogId: rebooking.serviceCatalogId,
    serviceName: rebooking.serviceName,
    description: rebooking.description,
    address: rebooking.address,
    photoUrls: rebooking.photos.map(({ url }) => url),
    // An answer can have the name of one of these; it stays in `rebooking.answers`.
    categoryId: undefined, categoryName: undefined, packageId: undefined, packageName: undefined, businessId: undefined,
    scheduledDate: undefined, urgency: undefined, budgetCents: undefined, orderId: undefined,
    rebooking,
    step: 2,
    updatedAt: new Date().toISOString(),
  };
}

const money = ({ price, currency }: Price) => `${currency} ${price.toFixed(2)}`;

/** Who gets the request and what it costs today. Never the price of the earlier order. */
export function rebookingText({ business, lowestPrice }: Rebooking): { price: string | null; text: string } {
  const from = lowestPrice && `From ${money(lowestPrice)}`;
  if (!business) return { price: from, text: 'Your request goes to the businesses that offer this service.' };
  if (!business.package) {
    return { price: from, text: `${business.name} can no longer be booked for this service. Your request goes to other businesses.` };
  }
  const { name, askedFirst, package: pkg } = business;
  return {
    price: `${pkg.name}: ${money(pkg)}`,
    text: askedFirst
      ? `${name} is asked first. If it cannot take your time, another business is searched, which may have another price. Nothing is booked before you confirm.`
      : `Your request goes to the businesses that offer this service, and ${name} can be one of them. Another business may have another price. Nothing is booked before you choose.`,
  };
}
