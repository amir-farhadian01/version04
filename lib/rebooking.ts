import { MatchAttemptStatus, OrderStatus, Prisma, type Order } from '@prisma/client';
import prisma from './db.js';
import { resolveEffectiveBookingMode } from './matching/eligibility.js';
import { photosJsonToUploadRows } from './orderPhotosForValidate.js';
import { snapshotSchemaForOrder } from './orderSnapshot.js';
import { ProviderNotEligibleError, requireBookablePackage } from './providerEligibility.js';
import type { ServiceQuestionnaireV1 } from './serviceDefinitionTypes.js';
import { validateServiceAnswers } from './serviceQuestionnaireValidate.js';

const REBOOKABLE_STATUSES: readonly OrderStatus[] = [
  OrderStatus.completed,
  OrderStatus.closed,
  OrderStatus.cancelled,
];

/** The order cannot be booked again. `status` and `body` are the answer to the caller. */
export class RebookingRefusedError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: { code: string; error: string },
  ) {
    super(body.error);
  }
}

/** The old order of this customer, once it is over. */
export async function requireRebookableOrder(orderId: string, customerId: string): Promise<Order> {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new RebookingRefusedError(404, { code: 'NOT_FOUND', error: 'Order not found' });
  if (order.customerId !== customerId) throw new RebookingRefusedError(403, { code: 'FORBIDDEN', error: 'Forbidden' });
  if (!REBOOKABLE_STATUSES.includes(order.status)) {
    throw new RebookingRefusedError(409, {
      code: 'ORDER_NOT_FINISHED',
      error: 'Only a finished or cancelled order can be booked again.',
    });
  }
  return order;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** What a new request takes over: never the price, the contract, the payment, the business or the status. */
export async function contentToRebook(order: Order): Promise<{
  serviceCatalogId: string;
  description: string;
  address: string;
  locationLat: number | null;
  locationLng: number | null;
  answers: Prisma.InputJsonObject;
  photos: Prisma.InputJsonArray;
}> {
  let schema: ServiceQuestionnaireV1;
  try {
    schema = await snapshotSchemaForOrder(order.serviceCatalogId);
  } catch {
    throw new RebookingRefusedError(409, {
      code: 'SERVICE_UNAVAILABLE',
      error: 'This service is no longer offered. Choose another service.',
    });
  }
  // The questions may have changed since: an answer that no longer fits is asked again.
  const fields = new Set(schema.fields.map(({ id }) => id));
  const photoFields = new Set(schema.fields.filter(({ type }) => type === 'photo').map(({ id }) => id));
  const photos = (Array.isArray(order.photos) ? order.photos : []).filter((photo) =>
    isRecord(photo) && (photo.fieldId ? photoFields.has(String(photo.fieldId)) : photoFields.size === 1));
  const answers = Object.fromEntries(
    Object.entries(isRecord(order.answers) ? order.answers : {}).filter(([id]) => fields.has(id)),
  );
  const uploads = photosJsonToUploadRows(photos, schema);
  const { errors } = validateServiceAnswers(schema, answers, uploads.ok ? uploads.rows : []);
  for (const id of Object.keys(errors)) delete answers[id];
  return {
    serviceCatalogId: order.serviceCatalogId,
    description: order.description,
    address: order.address,
    locationLat: order.locationLat,
    locationLng: order.locationLng,
    answers: answers as Prisma.InputJsonObject,
    photos: uploads.ok ? (photos as Prisma.InputJsonArray) : [],
  };
}

/**
 * The business of the old order. `package` with its price of today is there only when it
 * can still be booked, and `askedFirst` when the search can start with it.
 */
export async function earlierBusiness(order: Order) {
  const { matchedPackageId: packageId, matchedProviderId: providerId, matchedWorkspaceId: workspaceId } = order;
  if (!workspaceId) return null;
  const { name } = await prisma.company.findUniqueOrThrow({ where: { id: workspaceId }, select: { name: true } });
  const unavailable = { name, askedFirst: false, package: null };
  if (!packageId || !providerId) return unavailable;
  try {
    await requireBookablePackage(prisma, { packageId, providerId, workspaceId });
  } catch (error) {
    if (error instanceof ProviderNotEligibleError) return unavailable;
    throw error;
  }
  const pkg = await prisma.providerServicePackage.findUniqueOrThrow({
    where: { id: packageId },
    select: { name: true, finalPrice: true, currency: true, bookingMode: true, serviceCatalog: { select: { lockedBookingMode: true } } },
  });
  // The search finds direct bookings and invitations only.
  const mode = resolveEffectiveBookingMode(pkg.serviceCatalog, pkg);
  if (mode !== 'direct_booking' && mode !== 'quote_first') return unavailable;
  return {
    name,
    askedFirst: mode === 'direct_booking',
    package: { name: pkg.name, price: pkg.finalPrice, currency: pkg.currency },
  };
}

/** The lowest price of today for a service, like the public catalog shows it. */
export async function lowestPrice(serviceCatalogId: string): Promise<{ price: number; currency: string } | null> {
  const pkg = await prisma.providerServicePackage.findFirst({
    where: { serviceCatalogId, isActive: true, archivedAt: null },
    orderBy: { finalPrice: 'asc' },
    select: { finalPrice: true, currency: true },
  });
  return pkg && { price: pkg.finalPrice, currency: pkg.currency };
}

type Request = { customerId: string; serviceCatalogId: string; originalOrderId: string | null; customerPicks: Prisma.JsonValue };

/** The package that the customer chose for this request, with its business. */
async function chosenPackage(order: Pick<Request, 'serviceCatalogId' | 'customerPicks'>) {
  const id = isRecord(order.customerPicks) ? order.customerPicks.packageId : null;
  if (typeof id !== 'string') return null;
  return prisma.providerServicePackage.findFirst({
    where: { id, serviceCatalogId: order.serviceCatalogId },
    select: { id: true, workspace: { select: { id: true, name: true } } },
  });
}

export async function chosenPackageId(order: Pick<Request, 'serviceCatalogId' | 'customerPicks'>): Promise<string | null> {
  return (await chosenPackage(order))?.id ?? null;
}

/** The package that the search tries first: the one the customer chose, or the one of the order that is booked again. */
export async function packageToAskFirst(order: Request): Promise<string | null> {
  const chosen = await chosenPackageId(order);
  if (chosen || !order.originalOrderId) return chosen;
  const original = await prisma.order.findFirst({
    where: { id: order.originalOrderId, customerId: order.customerId },
    select: { matchedPackageId: true },
  });
  return original?.matchedPackageId ?? null;
}

/** For the customer: whether the business they chose, or booked earlier, was found or invited this time, and whether it said no. */
export async function askedFirst(order: Request & {
  id: string;
  matchedWorkspaceId: string | null;
}): Promise<{ businessName: string; asked: boolean; turnedDown: boolean } | null> {
  const business = (await chosenPackage(order))?.workspace ?? (order.originalOrderId
    ? (await prisma.order.findUnique({
      where: { id: order.originalOrderId },
      select: { matchedWorkspace: { select: { id: true, name: true } } },
    }))?.matchedWorkspace
    : null);
  if (!business) return null;
  const attempts = await prisma.offerMatchAttempt.findMany({
    where: { offerId: order.id, workspaceId: business.id },
    select: { status: true },
  });
  const found = business.id === order.matchedWorkspaceId;
  return {
    businessName: business.name,
    asked: found || attempts.length > 0,
    turnedDown: !found && attempts.some(({ status }) => status === MatchAttemptStatus.declined || status === MatchAttemptStatus.expired),
  };
}
