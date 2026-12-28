import { BookingMode, OrderEntryPoint, OrderStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import prisma from './db.js';
import { refusedPackageIds } from './matchRefusal.js';
import { parseWorkspaceLatLng, resolveEffectiveBookingMode } from './matching/eligibility.js';
import { manualMatchOffer } from './matching/orchestrator.js';
import { orderSearchLockKey } from './orderCancellation.js';
import { phaseFromStatus } from './orderPhase.js';
import { findOrderPlace, LONGEST_ADDRESS } from './orderPlace.js';
import { tellBusinessesOfRequest } from './requestNotices.js';
import { distanceKm } from './today/area.js';

/**
 * A job that somebody described in their own words, without choosing a service. It is an ordinary order
 * under a service that no list shows, until an admin connects it by hand to the package of a business.
 */
const SLUG = 'written-request';
export const JOBS = ['car', 'hair', 'plumber', 'cleaning', 'garden'] as const;
const PHOTO = /^\/uploads\/[0-9a-f-]{36}\.(jpg|png|webp|gif|heic|avif)$/;
const FARTHEST_KM = 50;
const LONGEST_LIST = 30;
const SAME_TEXT_MS = 10 * 60_000;
const MOST_OPEN = 10;

export const writtenRequestSchema = z.object({
  text: z.string().trim().min(3).max(1000),
  job: z.enum(JOBS).nullish(),
  photos: z.array(z.string().regex(PHOTO)).max(4).default([]),
  when: z.enum(['asap', 'this_week', 'specific']),
  scheduledAt: z.string().datetime({ offset: true }).nullish(),
  address: z.string().trim().min(3).max(LONGEST_ADDRESS),
}).refine(({ when, scheduledAt }) => when !== 'specific' || (scheduledAt != null && Date.parse(scheduledAt) > Date.now()), { path: ['scheduledAt'], message: 'Choose a time in the future' });
export type WrittenRequest = z.infer<typeof writtenRequestSchema>;

export class RequestRefusedError extends Error {
  constructor(readonly code: 'TOO_MANY_OPEN' | 'NOT_WAITING' | 'BUSINESS_NOT_AVAILABLE') { super(code); }
}

/** Waiting for an admin: sent, and no business holds it. Also after the customer refused one and no other was found. */
const WAITING = {
  status: OrderStatus.submitted,
  matchedWorkspaceId: null,
  customerPicks: { path: ['written'], equals: true },
} satisfies Prisma.OrderWhereInput;

const lock = (tx: Prisma.TransactionClient, key: string) => tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${key}, 0))`;

export async function saveWrittenRequest(customerId: string, request: WrittenRequest): Promise<{ id: string }> {
  // A person reads the request, so an address nobody can look up is no reason to refuse it.
  const place = await findOrderPlace(request.address);
  const position = typeof place === 'string' ? null : place;
  const service = await prisma.serviceCatalog.upsert({
    where: { slug: SLUG },
    update: {},
    create: { slug: SLUG, name: 'Written request', category: 'Written request', isActive: false, archivedAt: new Date() },
    select: { id: true },
  });
  return prisma.$transaction(async (tx) => {
    // Two taps, or a second try after a lost answer, are one request.
    await lock(tx, `written-request:${customerId}`);
    const now = new Date();
    const same = await tx.order.findFirst({
      where: { ...WAITING, customerId, description: request.text, address: request.address, submittedAt: { gt: new Date(now.getTime() - SAME_TEXT_MS) } },
      select: { id: true },
    });
    if (same) return same;
    if ((await tx.order.count({ where: { ...WAITING, customerId } })) >= MOST_OPEN) throw new RequestRefusedError('TOO_MANY_OPEN');
    const order = await tx.order.create({
      data: {
        customerId,
        serviceCatalogId: service.id,
        entryPoint: OrderEntryPoint.direct,
        schemaSnapshot: {},
        answers: {},
        customerPicks: { written: true, job: request.job ?? null },
        photos: request.photos.map((url) => ({ url, fileName: url.split('/').pop()!, mimeType: `image/${url.split('.').pop()!.replace('jpg', 'jpeg')}`, sizeBytes: 0 })),
        description: request.text,
        scheduleFlexibility: request.when,
        scheduledAt: request.when === 'specific' ? new Date(request.scheduledAt!) : null,
        address: request.address,
        locationLat: position?.lat ?? null,
        locationLng: position?.lng ?? null,
        status: OrderStatus.submitted,
        phase: phaseFromStatus(OrderStatus.submitted),
        submittedAt: now,
      },
      select: { id: true },
    });
    await tx.auditLog.create({ data: { actorId: customerId, action: 'ORDER_SUBMITTED', resourceType: 'order', resourceId: order.id } });
    return order;
  });
}

/** For the admin panel, the one that waits longest first. */
export async function waitingRequests() {
  const orders = await prisma.order.findMany({
    where: WAITING,
    orderBy: { submittedAt: 'asc' },
    take: 100,
    select: {
      id: true, description: true, photos: true, address: true, locationLat: true, scheduleFlexibility: true, scheduledAt: true, submittedAt: true, customerPicks: true,
      customer: { select: { displayName: true, firstName: true, lastName: true, email: true, phone: true } },
    },
  });
  return orders.map(({ customer, customerPicks, locationLat, photos, ...order }) => ({
    ...order,
    photos: (photos as { url?: string }[]).flatMap(({ url }) => (url ? [url] : [])),
    job: (customerPicks as { job?: string | null }).job ?? null,
    placeKnown: locationLat != null,
    customer: {
      name: customer.displayName?.trim() || `${customer.firstName ?? ''} ${customer.lastName ?? ''}`.trim() || customer.email,
      email: customer.email,
      phone: customer.phone,
    },
  }));
}

/** Packages with a fixed price of businesses that may be booked, nearest first. The rules are those of `lib/matching/eligibility.ts`. */
export async function businessesFor(orderId: string, search = '', packageId?: string) {
  const order = await prisma.order.findFirst({ where: { ...WAITING, id: orderId }, select: { customerId: true, locationLat: true, locationLng: true } });
  if (!order) throw new RequestRefusedError('NOT_WAITING');
  const at = order.locationLat != null && order.locationLng != null ? { lat: order.locationLat, lng: order.locationLng } : null;
  const words = search.trim().split(/\s+/).filter(Boolean).slice(0, 5);
  const packages = await prisma.providerServicePackage.findMany({
    where: {
      id: { notIn: await refusedPackageIds(orderId), ...(packageId ? { equals: packageId } : {}) },
      isActive: true,
      archivedAt: null,
      providerId: { not: order.customerId },
      bookingMode: { notIn: [BookingMode.quote_first, BookingMode.walk_in] },
      serviceCatalog: { isActive: true },
      workspace: { kycStatus: 'verified', ownerId: { not: order.customerId } },
      provider: { isVerified: true, status: 'active' },
      AND: words.map((word) => {
        const contains = { contains: word, mode: 'insensitive' as const };
        return { OR: [{ name: contains }, { workspace: { name: contains } }, { serviceCatalog: { name: contains } }, { serviceCatalog: { category: contains } }] };
      }),
    },
    take: 1000,
    include: { workspace: { select: { id: true, name: true, location: true } }, serviceCatalog: true },
  });
  return packages.flatMap((pkg) => {
    const place = parseWorkspaceLatLng(pkg.workspace.location);
    const mode = resolveEffectiveBookingMode(pkg.serviceCatalog, pkg);
    if (!place || mode === 'quote_first' || mode === 'walk_in') return [];
    const far = at ? distanceKm(at, place) : null;
    if (far != null && far > FARTHEST_KM) return [];
    return [{
      packageId: pkg.id, packageName: pkg.name, price: pkg.finalPrice, currency: pkg.currency,
      serviceId: pkg.serviceCatalogId, service: pkg.serviceCatalog.name, business: pkg.workspace.name, distanceKm: far,
    }];
  }).sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0) || a.business.localeCompare(b.business)).slice(0, LONGEST_LIST);
}

/** Gives the request to a business. The customer still confirms it, and the business sees the address only after that. */
export async function connectRequest(orderId: string, packageId: string, adminId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    // The match saves the order by itself: nobody can cancel or connect it until that has ended.
    await lock(tx, orderSearchLockKey(orderId));
    const order = await prisma.order.findFirst({ where: { ...WAITING, id: orderId }, select: { serviceCatalogId: true, customerId: true } });
    if (!order) throw new RequestRefusedError('NOT_WAITING');
    const [chosen] = await businessesFor(orderId, '', packageId);
    if (!chosen) throw new RequestRefusedError('BUSINESS_NOT_AVAILABLE');
    const setService = (serviceCatalogId: string) => prisma.order.updateMany({ where: { ...WAITING, id: orderId }, data: { serviceCatalogId } });
    if ((await setService(chosen.serviceId)).count !== 1) throw new RequestRefusedError('NOT_WAITING');
    try {
      await manualMatchOffer(orderId, packageId, adminId);
    } catch (err) {
      await setService(order.serviceCatalogId);
      throw err;
    }
    await prisma.notification.create({
      data: {
        userId: order.customerId,
        title: 'A business for your request',
        message: `${chosen.business} can do it. Look at the price and confirm the booking.`,
        type: 'request',
        link: `/orders/${orderId}`,
      },
    }).catch((err: unknown) => console.error('Could not tell the customer about a business:', err));
  }, { timeout: 30_000 });
  await tellBusinessesOfRequest(orderId);
}
