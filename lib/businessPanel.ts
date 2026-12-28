import { InvoiceStatus, MatchAttemptStatus, OrderEntryPoint, OrderStatus, type Prisma } from '@prisma/client';
import { z } from 'zod';
import { FIRST_JOB_RATE, splitPrice } from './appFee.js';
import { lockProviderCalendar, USUAL_MINUTES } from './bookingCapacity.js';
import { customerNameForBusiness, pickedWorkspaceWhere } from './customerContact.js';
import prisma from './db.js';
import { lockStaffTime } from './staffTime.js';
import { workspaceCrmCustomerScope } from './workspaceAccess.js';
import { holdOwnCustomer } from './workspaceAccess.js';

/** The simple panel of a business: customers, calendar, invoices and prices. Who may use it is checked in the route. */

const LONGEST_LIST = 500;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Far above a small business; stops a flood. */
const MOST_CUSTOMERS = 10_000;
const MOST_COMING_APPOINTMENTS = 5_000;
const LONGEST_MINUTES = 12 * 60;

const optionalText = (longest: number) => z.string().trim().max(longest).nullish().transform((value) => value || null);

export const ownCustomerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: optionalText(40),
  email: z.union([z.literal(''), z.string().trim().email().max(200)]).nullish().transform((value) => value || null),
  address: optionalText(300),
  note: optionalText(1000),
});
export type OwnCustomer = z.infer<typeof ownCustomerSchema>;

export const appointmentSchema = z.object({
  customerId: z.string().min(1).max(100),
  job: z.string().trim().min(1).max(200),
  startAt: z.string().datetime({ offset: true }).refine((value) => Date.parse(value) > Date.now() - 365 * DAY),
  minutes: z.number().int().min(5).max(LONGEST_MINUTES),
});
export type NewAppointment = z.infer<typeof appointmentSchema>;

export const calendarRangeSchema = z.object({
  from: z.string().datetime({ offset: true }),
  to: z.string().datetime({ offset: true }),
}).refine(({ from, to }) => Date.parse(to) > Date.parse(from) && Date.parse(to) - Date.parse(from) <= 32 * DAY, { path: ['to'], message: 'Ask for one month or less' });

export class PanelRefusedError extends Error {
  constructor(readonly status: 404 | 409, readonly code: 'NOT_FOUND' | 'TIME_TAKEN' | 'TOO_MANY') { super(code); }
}

const OWN_FIELDS = { id: true, name: true, phone: true, email: true, address: true, note: true } as const;
const APP_FIELDS = { id: true, displayName: true, firstName: true, lastName: true, phone: true, email: true, address: true } as const;

/** Customers added by hand and customers who booked in the app, by name. */
export async function panelCustomers(workspaceId: string, search: string, canRemove: boolean) {
  const text = { contains: search, mode: 'insensitive' } as const;
  const ownWhere: Prisma.WorkspaceCustomerWhereInput = {
    workspaceId, archivedAt: null, ...(search ? { OR: [{ name: text }, { phone: text }, { email: text }] } : {}),
  };
  const appWhere: Prisma.UserWhereInput = {
    AND: [workspaceCrmCustomerScope(workspaceId), search ? { OR: [{ displayName: text }, { firstName: text }, { lastName: text }, { phone: text }, { email: text }] } : {}],
  };
  const [own, app, ownTotal, appTotal] = await Promise.all([
    prisma.workspaceCustomer.findMany({ where: ownWhere, select: OWN_FIELDS, orderBy: { name: 'asc' }, take: LONGEST_LIST }),
    prisma.user.findMany({ where: appWhere, select: APP_FIELDS, orderBy: { displayName: 'asc' }, take: LONGEST_LIST }),
    prisma.workspaceCustomer.count({ where: ownWhere }),
    prisma.user.count({ where: appWhere }),
  ]);
  const customers = [
    ...own.map((customer) => ({ ...customer, from: 'own' as const })),
    ...app.map((user) => ({
      id: user.id, name: customerNameForBusiness(user, true), phone: user.phone, email: user.email, address: null, note: null, from: 'app' as const,
    })),
  ].sort((a, b) => a.name.localeCompare(b.name));
  return { customers, total: ownTotal + appTotal, canRemove };
}

export async function addOwnCustomer(workspaceId: string, customer: OwnCustomer) {
  if (await prisma.workspaceCustomer.count({ where: { workspaceId } }) >= MOST_CUSTOMERS) throw new PanelRefusedError(409, 'TOO_MANY');
  return prisma.workspaceCustomer.create({ data: { workspaceId, ...customer }, select: OWN_FIELDS });
}

/** What is left of a name or a job once it is erased. */
const ERASED = '—';

/** Takes the customer off the list, with their coming appointments, and erases their details, except what an invoice still needs. */
export async function removeOwnCustomer(workspaceId: string, id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    // First, so that a new invoice or appointment waits, and then finds the customer gone (`holdOwnCustomer`).
    const { count } = await tx.workspaceCustomer.updateMany({ where: { id, workspaceId, archivedAt: null }, data: { note: null, archivedAt: new Date() } });
    if (count === 0) throw new PanelRefusedError(404, 'NOT_FOUND');
    await tx.staffSlotBlock.deleteMany({ where: { workspaceId, workspaceCustomerId: id, endAt: { gt: new Date() } } });
    // A draft that was thrown away needs nobody's name.
    const invoiced = await tx.invoice.count({
      where: { workspaceId, workspaceCustomerId: id, OR: [{ archivedAt: null }, { sentAt: { not: null } }, { paidAt: { not: null } }] },
    });
    if (invoiced > 0) return;
    await tx.workspaceCustomer.update({ where: { id }, data: { name: ERASED, phone: null, email: null, address: null } });
    await tx.staffSlotBlock.updateMany({ where: { workspaceId, workspaceCustomerId: id }, data: { reason: ERASED } });
  });
}

export async function changeOwnCustomer(workspaceId: string, id: string, data: OwnCustomer): Promise<void> {
  const { count } = await prisma.workspaceCustomer.updateMany({ where: { id, workspaceId, archivedAt: null }, data });
  if (count === 0) throw new PanelRefusedError(404, 'NOT_FOUND');
}

/** Who looks: the owner and admins manage everything, staff what they wrote themselves. */
export interface Viewer { userId: string; manages: boolean }

/** Appointments made by hand and confirmed app bookings with a time, by time. */
export async function panelCalendar(workspaceId: string, from: Date, to: Date, viewer: Viewer) {
  const [blocks, orders] = await Promise.all([
    prisma.staffSlotBlock.findMany({
      where: { workspaceId, workspaceCustomerId: { not: null }, startAt: { gte: from, lt: to } },
      select: { id: true, staffId: true, startAt: true, endAt: true, reason: true, workspaceCustomer: { select: { name: true, phone: true, address: true } } },
      orderBy: { startAt: 'asc' },
      take: LONGEST_LIST,
    }),
    prisma.order.findMany({
      where: { AND: [pickedWorkspaceWhere(workspaceId), { status: { not: OrderStatus.cancelled }, scheduledAt: { gte: from, lt: to } }] },
      select: {
        id: true, scheduledAt: true, address: true,
        serviceCatalog: { select: { name: true } }, matchedPackage: { select: { name: true, durationMinutes: true } },
        customer: { select: { displayName: true, firstName: true, lastName: true, phone: true } },
      },
      orderBy: { scheduledAt: 'asc' },
      take: LONGEST_LIST,
    }),
  ]);
  return [
    ...blocks.map(({ id, staffId, startAt, endAt, reason, workspaceCustomer }) => ({
      id, from: 'own' as const, startAt, endAt, job: reason ?? '', customer: workspaceCustomer!.name, phone: workspaceCustomer!.phone, address: workspaceCustomer!.address, canRemove: viewer.manages || staffId === viewer.userId,
    })),
    ...orders.map((order) => ({
      id: order.id, from: 'app' as const, startAt: order.scheduledAt!, endAt: null, job: order.matchedPackage?.name ?? order.serviceCatalog.name,
      customer: customerNameForBusiness(order.customer, true), phone: order.customer.phone, address: order.address, canRemove: false,
    })),
  ].sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
}

/** Takes the time of whoever writes it down, unless they are busy then, here or in another business. */
export async function addAppointment(workspaceId: string, staffId: string, { customerId, job, startAt, minutes }: NewAppointment) {
  const start = new Date(startAt);
  const end = new Date(start.getTime() + minutes * MINUTE);
  return prisma.$transaction(async (tx) => {
    // The same locks as an app booking, in one order.
    await lockProviderCalendar(tx, { id: '', scheduledAt: start, scheduleFlexibility: 'specific' }, staffId);
    await lockStaffTime(tx, staffId);
    if (!await holdOwnCustomer(tx, workspaceId, customerId)) throw new PanelRefusedError(404, 'NOT_FOUND');
    const block = await tx.staffSlotBlock.findFirst({ where: { staffId, startAt: { lt: end }, endAt: { gt: start } }, select: { id: true } });
    const orders = await tx.order.findMany({
      where: {
        // A walk-in has no fixed time, but takes the time from when it was made.
        matchedProviderId: staffId, OR: [{ scheduleFlexibility: 'specific' }, { scheduleFlexibility: 'asap', entryPoint: OrderEntryPoint.direct }], scheduledAt: { gt: new Date(start.getTime() - DAY), lt: end },
        status: { in: [OrderStatus.contracted, OrderStatus.paid, OrderStatus.in_progress] },
      },
      select: { scheduledAt: true, matchedPackage: { select: { durationMinutes: true } } },
    });
    const booked = orders.some((order) => order.scheduledAt!.getTime() + (order.matchedPackage?.durationMinutes ?? USUAL_MINUTES) * MINUTE > start.getTime());
    const coming = await tx.staffSlotBlock.count({ where: { workspaceId, workspaceCustomerId: { not: null }, endAt: { gt: new Date() } } });
    if (coming >= MOST_COMING_APPOINTMENTS) throw new PanelRefusedError(409, 'TOO_MANY');
    if (block || booked) throw new PanelRefusedError(409, 'TIME_TAKEN');
    return tx.staffSlotBlock.create({
      data: { staffId, workspaceId, startAt: start, endAt: end, reason: job, workspaceCustomerId: customerId }, select: { id: true },
    });
  });
}

export async function removeAppointment(workspaceId: string, id: string, viewer: Viewer): Promise<void> {
  const { count } = await prisma.staffSlotBlock.deleteMany({ where: { id, workspaceId, workspaceCustomerId: { not: null }, ...(viewer.manages ? {} : { staffId: viewer.userId }) } });
  if (count === 0) throw new PanelRefusedError(404, 'NOT_FOUND');
}

export async function panelPrices(workspaceId: string) {
  const packages = await prisma.providerServicePackage.findMany({
    where: { workspaceId, archivedAt: null },
    select: { id: true, name: true, description: true, durationMinutes: true, finalPrice: true, isActive: true, serviceCatalog: { select: { name: true } } },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  return {
    rate: FIRST_JOB_RATE,
    prices: packages.map(({ id, name, description, durationMinutes, finalPrice, isActive, serviceCatalog }) => ({ id, name, description, minutes: durationMinutes, service: serviceCatalog.name, price: finalPrice, active: isActive, ...splitPrice(finalPrice) })),
  };
}

export async function panelHome(workspaceId: string, viewer: Viewer) {
  const now = new Date();
  const [company, calendar, unpaid, requests] = await Promise.all([
    prisma.company.findUniqueOrThrow({ where: { id: workspaceId }, select: { name: true } }),
    panelCalendar(workspaceId, now, new Date(now.getTime() + 7 * DAY), viewer),
    prisma.invoice.aggregate({ where: { workspaceId, archivedAt: null, status: { in: [InvoiceStatus.SENT, InvoiceStatus.OVERDUE] } }, _count: true, _sum: { total: true } }),
    prisma.offerMatchAttempt.count({ where: { workspaceId, status: MatchAttemptStatus.invited, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } }),
  ]);
  return { name: company.name, next: calendar[0] ?? null, unpaid: { count: unpaid._count, cents: unpaid._sum.total ?? 0 }, requests };
}
