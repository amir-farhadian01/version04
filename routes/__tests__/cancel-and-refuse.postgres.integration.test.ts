// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import crypto from 'crypto';
import express from 'express';
import request from 'supertest';
import { BookingMode, ContractVersionStatus, MatchAttemptStatus, OrderStatus } from '@prisma/client';
import prisma from '../../lib/db.js';
import ordersRoutes from '../orders.js';
import workspacesRoutes from '../workspaces.js';
import staffRoutes from '../staff.js';
import staffScheduleRoutes from '../staffSchedule.js';
import orderContractsRoutes from '../orderContracts.js';
import { DeliveryService } from '../../lib/delivery/service.js';
import { signAccessToken } from '../../lib/jwt.js';

/** Runs while the search is about to save its invitations. */
const duringSearch = vi.hoisted(() => ({ run: async () => {} }));
vi.mock('../../lib/matching/roundRobin.js', async (original) => {
  const real = await original<typeof import('../../lib/matching/roundRobin.js')>();
  return { ...real, roundRobinInviteOffer: async (...args: Parameters<typeof real.roundRobinInviteOffer>) => {
    await duringSearch.run();
    return real.roundRobinInviteOffer(...args);
  } };
});

// Opt-in, like orders.persistence: a disposable loopback database named cycle* only.
const isolatedTarget = (() => {
  try {
    const target = new URL(process.env.DATABASE_URL ?? '');
    return target.hostname === '127.0.0.1' && target.pathname.slice(1).startsWith('cycle');
  } catch {
    return false;
  }
})();
const describePostgres = process.env.RUN_POSTGRES_ORDER_SELECTION === '1' && isolatedTarget ? describe : describe.skip;

const suffix = `cancel-${Date.now()}`;
const app = express();
app.use(express.json());
app.use('/api/orders/:orderId/contracts', orderContractsRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/staff', staffScheduleRoutes);
app.use('/api/workspaces', workspacesRoutes);

describePostgres('Cancelling and refusing (PostgreSQL, opt-in disposable target only)', () => {
  const customer = crypto.randomUUID();
  type Id = ReturnType<typeof crypto.randomUUID>;
  type Business = { owner: Id; workspace: string; pkg: string };
  type Catalog = { id: string; businesses: Business[] };
  let product = '';

  const call = (path: string, userId: string, body: object = {}) => request(app).post(`/api/${path}`)
    .set('Authorization', `Bearer ${signAccessToken({ userId, role: userId === customer ? 'customer' : 'provider', email: `${userId}@example.invalid` })}`)
    .send(body);
  const read = (id: string) => prisma.order.findUniqueOrThrow({ where: { id }, include: { jobRecord: true, matchAttempts: true } });
  const user = (id: string, role: 'customer' | 'provider') => prisma.user.create({ data: {
    id, email: `${id}@example.invalid`, normalizedEmail: `${id}@example.invalid`, password: 'synthetic', role,
    isVerified: true, status: 'active', onboardingInterests: [],
  } });
  const addPackage = (catalogId: string, { owner, workspace }: { owner: Id; workspace: string }, bookingMode: BookingMode, maxDailyBookings = 5) =>
    prisma.providerServicePackage.create({ data: {
      providerId: owner, workspaceId: workspace, serviceCatalogId: catalogId, name: `Package ${crypto.randomUUID()}`, finalPrice: 79, bookingMode, maxDailyBookings,
    } });

  /** A service of its own for each test, so that a search finds only the businesses of that test. */
  const catalog = async (modes: BookingMode[], maxDailyBookings = 5): Promise<Catalog> => {
    const name = `${suffix}-${crypto.randomUUID()}`;
    const { id } = await prisma.serviceCatalog.create({ data: { name, category: 'test', slug: name } });
    const businesses: Business[] = [];
    for (const [index, mode] of modes.entries()) {
      const owner = crypto.randomUUID();
      await user(owner, 'provider');
      const workspace = (await prisma.company.create({ data: {
        ownerId: owner, name: `Business ${index}`, slug: `${name}-${index}`, kycStatus: 'verified', location: { lat: 43.7, lng: -79.4 },
      } })).id;
      businesses.push({ owner, workspace, pkg: (await addPackage(id, { owner, workspace }, mode, maxDailyBookings)).id });
    }
    return { id, businesses };
  };
  const order = (catalogId: string, status: OrderStatus, business?: Business, more: object = {}) => prisma.order.create({ data: {
    customerId: customer, serviceCatalogId: catalogId, schemaSnapshot: {}, answers: {}, photos: [], description: 'A synthetic request.',
    scheduleFlexibility: 'asap', address: 'Synthetic address', locationLat: 43.7, locationLng: -79.4, status,
    phase: status === OrderStatus.contracted ? 'job' : 'order',
    ...(business ? { matchedProviderId: business.owner, matchedWorkspaceId: business.workspace, matchedPackageId: business.pkg } : {}),
    ...(status === OrderStatus.contracted ? { jobRecord: { create: { status: 'scheduled' } } } : {}),
    ...more,
  } });
  const attempt = (orderId: string, business: Business, status: MatchAttemptStatus) => prisma.offerMatchAttempt.create({ data: {
    offerId: orderId, packageId: business.pkg, providerId: business.owner, workspaceId: business.workspace, status, score: 1,
    invitedAt: new Date(), expiresAt: new Date(Date.now() + 3_600_000),
  } });
  const reason = { reason: 'The date does not work' };

  beforeAll(async () => { await user(customer, 'customer'); });
  afterAll(async () => { await prisma.$disconnect(); });

  it('closes everything of a cancelled booking and keeps the stock', async () => {
    const { id: catalogId, businesses: [business, other] } = await catalog([BookingMode.quote_first, BookingMode.quote_first]);
    product = (await prisma.product.create({ data: { workspaceId: business!.workspace, name: 'Oil', unit: 'each', unitPrice: 1, stockQuantity: 5 } })).id;
    await prisma.productInPackage.create({ data: {
      packageId: business!.pkg, productId: product, quantity: 2, snapshotUnitPrice: 1, snapshotCurrency: 'CAD', snapshotProductName: 'Oil', snapshotUnit: 'each',
    } });
    const { id } = await order(catalogId, OrderStatus.contracted, business);
    await attempt(id, business!, MatchAttemptStatus.matched);
    await attempt(id, other!, MatchAttemptStatus.invited);
    const contract = await prisma.orderContract.create({ data: { orderId: id } });
    const version = await prisma.contractVersion.create({ data: {
      contractId: contract.id, versionNumber: 1, status: ContractVersionStatus.sent, title: 'Contract',
      sentById: business!.owner, sentAt: new Date(), termsMarkdown: 'Terms', policiesMarkdown: '',
    } });
    await prisma.staffSlotBlock.create({ data: {
      staffId: business!.owner, workspaceId: business!.workspace, orderId: id, startAt: new Date(), endAt: new Date(Date.now() + 3_600_000),
    } });

    expect((await call(`orders/${id}/cancel`, business!.owner, reason)).status).toBe(200);
    const after = await read(id);
    expect(after).toMatchObject({ status: OrderStatus.cancelled, cancelReason: reason.reason, jobRecord: { status: 'cancelled' } });
    expect(after.matchAttempts.map(({ status }) => status)).toEqual(['superseded', 'superseded']);
    expect((await prisma.contractVersion.findUniqueOrThrow({ where: { id: version.id } })).status).toBe(ContractVersionStatus.superseded);
    expect(await prisma.staffSlotBlock.count({ where: { orderId: id } })).toBe(0);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product } })).stockQuantity).toBe(5);
    expect(await prisma.notification.count({ where: { userId: customer, link: `/orders/${id}`, message: { contains: 'Business 0. Reason: The date' } } })).toBe(1);
    const seen = await request(app).get('/api/orders/provider/me').set('Authorization',
      `Bearer ${signAccessToken({ userId: business!.owner, role: 'provider', email: 'x@example.invalid' })}`);
    expect(seen.body.items).toEqual([expect.objectContaining({ id, status: 'cancelled', cancelledBy: 'business', cancelReason: reason.reason })]);
  });

  it('tells a business that waited for the choice, without the reason, and not one that did not answer', async () => {
    const { id: catalogId, businesses: [waiting, silent] } = await catalog([BookingMode.quote_first, BookingMode.quote_first]);
    const { id } = await order(catalogId, OrderStatus.matching);
    const invitation = await attempt(id, waiting!, MatchAttemptStatus.invited);
    await attempt(id, silent!, MatchAttemptStatus.invited);
    await prisma.offerMatchAttempt.update({ where: { id: invitation.id }, data: { score: 1.234, distanceKm: 1.234, metadata: { distanceTerm: 1.234 } } });
    const accepted = await call(`workspaces/${waiting!.workspace}/inbox/${invitation.id}/accept`, waiting!.owner);
    expect(accepted.status).toBe(200);
    expect(accepted.body).toMatchObject({ score: null, metadata: null, distanceKm: 1 });
    expect(await prisma.auditLog.count({ where: { resourceId: id, action: 'ORDER_PROVIDER_ACCEPTED_INVITE', actorId: waiting!.owner } })).toBe(1);

    expect((await call(`orders/${id}/cancel`, customer, reason)).status).toBe(200);
    const notices = await prisma.notification.findMany({ where: { userId: { in: [waiting!.owner, silent!.owner] } } });
    expect(notices).toEqual([expect.objectContaining({ userId: waiting!.owner, title: 'Request cancelled', link: `/business/${waiting!.workspace}/messages` })]);
    expect(notices[0]!.message).not.toContain(reason.reason);
  });

  it('accepts a decline reason of 5 to 500 characters only', async () => {
    const { id: catalogId, businesses: [business] } = await catalog([BookingMode.quote_first]);
    const { id } = await order(catalogId, OrderStatus.matching);
    const invitation = await attempt(id, business!, MatchAttemptStatus.invited);
    for (const text of ['no', 'x'.repeat(501)]) {
      expect((await call(`workspaces/${business!.workspace}/inbox/${invitation.id}/decline`, business!.owner, { reason: text })).status).toBe(400);
      expect((await call(`orders/${id}/accept-invite`, business!.owner, { accepted: false, declineReason: text })).status).toBe(400);
    }
  });

  it('ends the delivery of a cancelled order and gives the driver the time back, unless the goods are on their way', async () => {
    const { id: catalogId, businesses: [business] } = await catalog([BookingMode.quote_first]);
    const { owner, workspace } = business!;
    const driver = await prisma.businessDriver.create({ data: { companyId: workspace, userId: owner, engagementType: 'hourly' } });
    const term = await prisma.driverCompensationTermVersion.create({ data: {
      businessDriverId: driver.id, versionNumber: 1, currency: 'CAD', components: [], proposedById: owner,
    } });
    const time = { startAt: new Date(Date.now() + 86_400_000), endAt: new Date(Date.now() + 90_000_000) };
    const delivery = async (status: 'accepted' | 'picked_up') => {
      const { id } = await order(catalogId, OrderStatus.contracted, business);
      const block = await prisma.staffSlotBlock.create({ data: { staffId: owner, workspaceId: workspace, orderId: id, ...time } });
      const fulfillment = await prisma.fulfillment.create({ data: {
        orderId: id, workspaceId: workspace, status, pickupAddressSnapshot: {}, dropoffAddressSnapshot: {}, createdById: owner,
      } });
      const assignment = await prisma.deliveryAssignment.create({ data: {
        fulfillmentId: fulfillment.id, businessDriverId: driver.id, compensationTermId: term.id, offeredById: owner, status: 'accepted', staffSlotBlockId: block.id,
      } });
      await prisma.fulfillment.update({ where: { id: fulfillment.id }, data: { currentAssignmentId: assignment.id } });
      expect((await call(`orders/${id}/cancel`, customer, reason)).status).toBe(200);
      return {
        delivery: (await prisma.fulfillment.findUniqueOrThrow({ where: { id: fulfillment.id } })).status,
        assignment: (await prisma.deliveryAssignment.findUniqueOrThrow({ where: { id: assignment.id } })).status,
        reserved: await prisma.staffSlotBlock.count({ where: { orderId: id } }),
      };
    };
    expect(await delivery('accepted')).toEqual({ delivery: 'cancelled', assignment: 'cancelled', reserved: 0 });
    expect(await prisma.notification.count({ where: { userId: owner, title: 'Delivery cancelled' } })).toBe(1);
    expect(await delivery('picked_up')).toEqual({ delivery: 'picked_up', assignment: 'accepted', reserved: 1 });
  });

  it('leaves no delivery of a cancelled order, also when it is made at the same moment', async () => {
    const { id: catalogId, businesses: [business] } = await catalog([BookingMode.quote_first]);
    await prisma.company.update({ where: { id: business!.workspace }, data: { deliveryOperationsEnabled: true } });
    const address = { line1: '1 Sample St', city: 'Toronto', province: 'ON', postalCode: 'M5V 2T6', country: 'CA' };
    for (let round = 0; round < 6; round += 1) {
      const { id } = await order(catalogId, OrderStatus.paid, business);
      const [made, cancelled] = await Promise.allSettled([
        new DeliveryService(prisma).createFulfillment(business!.owner, business!.workspace, {
          orderId: id, providerKey: 'internal', pickupAddress: address, dropoffAddress: address,
        }),
        call(`orders/${id}/cancel`, customer, reason),
      ]);
      expect(cancelled.status === 'fulfilled' && [200, 409]).toContain(cancelled.status === 'fulfilled' && cancelled.value.status);
      if (cancelled.status === 'fulfilled' && cancelled.value.status === 200) {
        const left = await prisma.fulfillment.findUnique({ where: { orderId: id } });
        expect([undefined, 'cancelled']).toContain(left?.status);
      }
      if (made.status === 'rejected') expect(made.reason).toMatchObject({ status: 404 });
    }
    // A delivery alone does not start the time estimate of the order again.
    const { id, updatedAt } = await order(catalogId, OrderStatus.in_progress, business);
    await new DeliveryService(prisma).createFulfillment(business!.owner, business!.workspace, {
      orderId: id, providerKey: 'internal', pickupAddress: address, dropoffAddress: address,
    });
    expect((await read(id)).updatedAt).toEqual(updatedAt);
  });

  it('no longer lets a provider act for a business they left, or an account that was suspended', async () => {
    const { id: catalogId, businesses: [business] } = await catalog([BookingMode.quote_first]);
    const provider = crypto.randomUUID();
    await user(provider, 'provider');
    const membership = { companyId: business!.workspace, userId: provider };
    await prisma.companyUser.create({ data: { ...membership, role: 'staff' } });
    const { id } = await order(catalogId, OrderStatus.contracted, business, { matchedProviderId: provider });
    const list = async () => {
      const { status, body } = await request(app).get('/api/orders/provider/me').set('Authorization',
        `Bearer ${signAccessToken({ userId: provider, role: 'provider', email: 'x@example.invalid' })}`);
      return [status, (body.items as unknown[] | undefined)?.length];
    };
    expect(await list()).toEqual([200, 1]);
    await prisma.company.update({ where: { id: business!.workspace }, data: { deliveryOperationsEnabled: true } });
    const driver = await prisma.businessDriver.create({ data: { companyId: business!.workspace, userId: provider, engagementType: 'hourly' } });
    const term = await prisma.driverCompensationTermVersion.create({ data: {
      businessDriverId: driver.id, versionNumber: 1, currency: 'CAD', components: [], proposedById: provider,
    } });
    const { id: deliveryOrder } = await order(catalogId, OrderStatus.in_progress, business);
    const address = { line1: '1 Sample St', city: 'Toronto', province: 'ON', postalCode: 'M5V 2T6', country: 'CA' };
    const fulfillment = await prisma.fulfillment.create({ data: {
      orderId: deliveryOrder, workspaceId: business!.workspace, pickupAddressSnapshot: address, dropoffAddressSnapshot: address, createdById: business!.owner,
    } });
    await prisma.deliveryAssignment.create({ data: {
      fulfillmentId: fulfillment.id, businessDriverId: driver.id, compensationTermId: term.id, offeredById: business!.owner,
    } });
    const service = new DeliveryService(prisma);
    const deliveries = async () => [await service.listAssignmentsForSelf(provider), await service.listRelationships(provider)].map(({ length }) => length);
    expect(await deliveries()).toEqual([1, 1]);
    await prisma.companyUser.delete({ where: { companyId_userId: membership } });
    expect(await list()).toEqual([200, 0]);
    expect(await deliveries()).toEqual([0, 0]);
    await expect(service.respondRelationship(provider, driver.id, { action: 'accept', expectedVersion: driver.version })).rejects.toMatchObject({ status: 404 });
    for (const action of ['start-job', 'cancel']) {
      expect([403, 404]).toContain((await call(`orders/${id}/${action}`, provider, reason)).status);
    }
    const finished = await order(catalogId, OrderStatus.completed, business, { matchedProviderId: provider });
    expect((await call(`orders/${finished.id}/review-customer`, provider, { rating: 1, review: '' })).status).toBe(403);
    expect((await call(`orders/${id}/cancel`, customer, reason)).status).toBe(200);
    expect(await prisma.notification.count({ where: { userId: provider } })).toBe(0);

    await prisma.user.update({ where: { id: provider }, data: { status: 'suspended' } });
    expect(await list()).toEqual([401, undefined]);
  });

  it('keeps staff changes inside the business', async () => {
    const { id: catalogId, businesses: [business, other] } = await catalog([BookingMode.quote_first, BookingMode.quote_first]);
    const { owner, workspace } = business!;
    const as = (method: 'get' | 'put' | 'delete', path: string, userId: string, body?: object) => request(app)[method](`/api/${path}`)
      .set('Authorization', `Bearer ${signAccessToken({ userId, role: 'provider', email: `${userId}@example.invalid` })}`).send(body);
    const [client, staff] = [crypto.randomUUID(), crypto.randomUUID()];
    for (const [id, role] of [[client, 'client'], [staff, 'staff']] as const) {
      await user(id, 'provider');
      await prisma.companyUser.create({ data: { companyId: workspace, userId: id, role } });
    }
    await prisma.user.update({ where: { id: staff }, data: { avatarUrl: '/uploads/sample.png' } });
    const { id } = await order(catalogId, OrderStatus.contracted, business);
    const { id: foreign } = await order(catalogId, OrderStatus.contracted, other);

    expect((await as('put', `orders/${id}/assign-staff`, client, { staffId: staff })).status).toBe(403);
    expect((await as('put', `orders/${id}/assign-staff`, owner, { staffId: staff })).status).toBe(200);

    const time = { startAt: new Date(Date.now() + 86_400_000).toISOString(), endAt: new Date(Date.now() + 90_000_000).toISOString() };
    const block = (orderId: string) => call(`staff/workspaces/${workspace}/staff/${staff}/block-slot`, owner, { ...time, orderId });
    expect((await block(foreign)).body.code).toBe('ORDER_NOT_FOUND');
    expect((await block(id)).status).toBe(201);

    const driver = await prisma.businessDriver.create({ data: { companyId: workspace, userId: staff, engagementType: 'hourly' } });
    const term = await prisma.driverCompensationTermVersion.create({ data: {
      businessDriverId: driver.id, versionNumber: 1, currency: 'CAD', components: [], proposedById: owner,
    } });
    const fulfillment = await prisma.fulfillment.create({ data: {
      orderId: id, workspaceId: workspace, status: 'accepted', pickupAddressSnapshot: {}, dropoffAddressSnapshot: {}, createdById: owner,
    } });
    await prisma.deliveryAssignment.create({ data: {
      fulfillmentId: fulfillment.id, businessDriverId: driver.id, compensationTermId: term.id, offeredById: owner, status: 'accepted',
    } });
    const remove = () => as('delete', `staff/${workspace}/${staff}`, owner);
    expect((await remove()).body.code).toBe('LIVE_DRIVER_WORK');
    await prisma.fulfillment.update({ where: { id: fulfillment.id }, data: { status: 'delivered' } });
    expect((await remove()).status).toBe(200);

    // An order without a business still belongs to the provider who was matched, and to nobody else.
    const { id: alone } = await order(catalogId, OrderStatus.contracted, undefined, { matchedProviderId: staff });
    expect((await as('get', `orders/${alone}/contracts`, staff)).status).toBe(200);
    expect((await as('get', `orders/${alone}/contracts`, owner)).status).toBe(403);
  });

  it('answers the invitation of the business the provider still works for, not an older one', async () => {
    const { id: catalogId, businesses: [left, current] } = await catalog([BookingMode.quote_first, BookingMode.quote_first]);
    const provider = crypto.randomUUID();
    await user(provider, 'provider');
    await prisma.companyUser.create({ data: { companyId: current!.workspace, userId: provider, role: 'staff' } });
    const { id } = await order(catalogId, OrderStatus.matching);
    const old = await attempt(id, { ...left!, owner: provider }, MatchAttemptStatus.invited);
    const valid = await attempt(id, { ...current!, owner: provider }, MatchAttemptStatus.invited);
    expect((await call(`orders/${id}/accept-invite`, provider, { accepted: true })).status).toBe(200);
    const status = async (attemptId: string) => (await prisma.offerMatchAttempt.findUniqueOrThrow({ where: { id: attemptId } })).status;
    expect([await status(old.id), await status(valid.id)]).toEqual(['invited', 'accepted']);
  });

  it('lets exactly one of a cancellation and a start or a confirmation win', async () => {
    const { id: catalogId, businesses: [business] } = await catalog([BookingMode.quote_first]);
    for (let round = 0; round < 4; round++) {
      const booked = await order(catalogId, OrderStatus.contracted, business);
      const started = await Promise.all([
        call(`orders/${booked.id}/start-job`, business!.owner), call(`orders/${booked.id}/cancel`, customer, reason),
      ]);
      expect(started.filter(({ status }) => status === 200)).toHaveLength(1);
      expect((await read(booked.id)).status).toBe(started[0]!.status === 200 ? OrderStatus.in_progress : OrderStatus.cancelled);

      const both = await order(catalogId, OrderStatus.contracted, business);
      const cancelled = await Promise.all([customer, business!.owner].map((who) => call(`orders/${both.id}/cancel`, who, reason)));
      expect(cancelled.filter(({ status }) => status === 200)).toHaveLength(1);

      // The customer confirms in one window and refuses or cancels in another one.
      for (const [path, body] of [['refuse-match', { packageId: business!.pkg }], ['cancel', reason]] as const) {
        const matched = await order(catalogId, OrderStatus.matched, business);
        await attempt(matched.id, business!, MatchAttemptStatus.matched);
        const answers = await Promise.all([
          call(`orders/${matched.id}/confirm-booking`, customer, { packageId: business!.pkg }), call(`orders/${matched.id}/${path}`, customer, body),
        ]);
        const after = await read(matched.id);
        // A cancellation that comes after the confirmation is one of a confirmed booking.
        if (path === 'refuse-match') expect(answers.filter(({ status }) => status === 200)).toHaveLength(1);
        if (answers[1]!.status === 200) expect(after.status).not.toBe(OrderStatus.contracted);
        else expect(after.status).toBe(OrderStatus.contracted);
      }
    }
  });

  it('confirms a full time for only one of two orders, and frees it after a cancellation', async () => {
    const { id: catalogId, businesses: [business] } = await catalog([BookingMode.quote_first], 1);
    const time = { scheduleFlexibility: 'specific', scheduledAt: new Date('2031-05-05T15:00:00Z') };
    const first = await order(catalogId, OrderStatus.matching, undefined, time);
    const second = await order(catalogId, OrderStatus.matched, business, time);
    const offer = await attempt(first.id, business!, MatchAttemptStatus.accepted);
    const choose = () => call(`orders/${first.id}/select-provider`, customer, { attemptId: offer.id });
    const confirm = () => call(`orders/${second.id}/confirm-booking`, customer, { packageId: business!.pkg });

    expect((await confirm()).status).toBe(200);
    expect((await choose()).body.code).toBe('CAPACITY_EXCEEDED');
    const open = await read(first.id);
    expect([open.status, open.matchAttempts[0]!.status]).toEqual([OrderStatus.matching, MatchAttemptStatus.accepted]);
    expect((await call(`orders/${second.id}/cancel`, customer, reason)).status).toBe(200);
    expect((await choose()).status).toBe(200);

    const late = await order(catalogId, OrderStatus.matched, business, time);
    expect((await call(`orders/${late.id}/confirm-booking`, customer, { packageId: business!.pkg })).body.code).toBe('CAPACITY_EXCEEDED');
    expect((await read(late.id)).status).toBe(OrderStatus.matched);
  });

  it('searches again without any package of a refused business', async () => {
    const found = await catalog([BookingMode.direct_booking, BookingMode.direct_booking]);
    const [first, second] = found.businesses as [Business, Business];
    await addPackage(found.id, { owner: first.owner, workspace: first.workspace }, BookingMode.direct_booking);
    const { id } = await order(found.id, OrderStatus.matched, first);
    await attempt(id, first, MatchAttemptStatus.matched);
    const refuse = (packageId: string, who: string = customer) => call(`orders/${id}/refuse-match`, who, { packageId });

    expect((await refuse(first.pkg, first.owner)).status).toBe(403);
    expect((await refuse(second.pkg)).body.code).toBe('ORDER_CHANGED');
    expect((await refuse(first.pkg)).body.order).toMatchObject({ status: 'matched', matchedWorkspaceId: second.workspace });

    // The second business declines: the first one, already refused, does not come back.
    const current = await prisma.offerMatchAttempt.findFirstOrThrow({ where: { offerId: id, status: MatchAttemptStatus.matched } });
    expect((await call(`workspaces/${second.workspace}/inbox/${current.id}/decline`, second.owner, { reason: 'No staff today' })).status).toBe(200);
    expect(await read(id)).toMatchObject({ status: OrderStatus.submitted, matchedProviderId: null });
  });

  it('gives one time to only one of two bookings that arrive together', async () => {
    const { id: catalogId, businesses: [business] } = await catalog([BookingMode.quote_first]);
    for (let round = 0; round < 4; round++) {
      const time = { scheduleFlexibility: 'specific', scheduledAt: new Date(Date.UTC(2032, 1, 1 + round, 15)) };
      const orders = await Promise.all([0, 1].map(() => order(catalogId, OrderStatus.matching, undefined, time)));
      const offers = await Promise.all(orders.map(({ id }) => attempt(id, business!, MatchAttemptStatus.accepted)));
      const answers = await Promise.all(orders.map(({ id }, i) =>
        call(`orders/${id}/select-provider`, customer, { attemptId: offers[i]!.id })));
      expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    }
  });

  it('asks the others, but neither who declined nor another package of who was refused', async () => {
    const found = await catalog([BookingMode.direct_booking, BookingMode.direct_booking, BookingMode.quote_first]);
    const [declined, refused, other] = found.businesses as [Business, Business, Business];
    const second = await addPackage(found.id, refused, BookingMode.quote_first);
    const { id } = await order(found.id, OrderStatus.matched, refused);
    await attempt(id, declined, MatchAttemptStatus.declined);
    await attempt(id, refused, MatchAttemptStatus.matched);
    const contract = await prisma.orderContract.create({ data: { orderId: id } });
    await prisma.contractVersion.create({ data: {
      contractId: contract.id, versionNumber: 1, status: ContractVersionStatus.sent, title: 'Contract',
      sentById: refused.owner, sentAt: new Date(), termsMarkdown: 'Terms', policiesMarkdown: '',
    } });
    expect((await call(`orders/${id}/refuse-match`, customer, { packageId: refused.pkg })).body.order.status).toBe('matching');
    const { matchAttempts } = await read(id);
    const invited = matchAttempts.filter(({ status }) => status === 'invited');
    expect(invited.map(({ workspaceId }) => workspaceId)).toEqual([other.workspace]);
    expect(matchAttempts.find(({ packageId }) => packageId === second.id)?.status).toBe('superseded');

    // The contract of the refused business is closed and does not bind the next one.
    expect((await prisma.contractVersion.findFirstOrThrow({ where: { contractId: contract.id } })).status).toBe('superseded');
    await prisma.offerMatchAttempt.update({ where: { id: invited[0]!.id }, data: { status: 'accepted' } });
    expect((await call(`orders/${id}/select-provider`, customer, { attemptId: invited[0]!.id })).status).toBe(200);
    expect((await call(`orders/${id}/start-job`, other.owner)).status).toBe(200);
  });

  it('keeps an offer that is still open when nobody new is found', async () => {
    const { id: catalogId, businesses: [open, refused] } = await catalog([BookingMode.quote_first, BookingMode.quote_first]);
    const { id } = await order(catalogId, OrderStatus.matched, refused);
    const offer = await attempt(id, open!, MatchAttemptStatus.accepted);
    await attempt(id, refused!, MatchAttemptStatus.matched);
    expect((await call(`orders/${id}/refuse-match`, customer, { packageId: refused!.pkg })).body.order.status).toBe('matching');
    expect((await call(`orders/${id}/select-provider`, customer, { attemptId: offer.id })).status).toBe(200);
  });

  it('says that the others are full, not that the search failed', async () => {
    const { id: catalogId, businesses: [refused, full] } = await catalog([BookingMode.direct_booking, BookingMode.direct_booking], 1);
    await prisma.serviceCatalog.update({ where: { id: catalogId }, data: { lockedBookingMode: BookingMode.direct_booking } });
    const time = { scheduleFlexibility: 'specific', scheduledAt: new Date('2033-05-05T15:00:00Z') };
    await order(catalogId, OrderStatus.contracted, full, time);
    const { id } = await order(catalogId, OrderStatus.matched, refused, time);
    await attempt(id, refused!, MatchAttemptStatus.matched);
    expect((await call(`orders/${id}/refuse-match`, customer, { packageId: refused!.pkg })).status).toBe(200);
    expect(await read(id)).toMatchObject({ status: OrderStatus.submitted, lastSubmitMatchOutcome: 'capacity_exceeded' });
  });

  it('does not reopen an order that is cancelled during the search', async () => {
    const { id: catalogId, businesses: [first] } = await catalog([BookingMode.direct_booking, BookingMode.quote_first]);
    const { id } = await order(catalogId, OrderStatus.matched, first);
    await attempt(id, first!, MatchAttemptStatus.matched);
    let during: { status: number; body: { code?: string } } | undefined;
    duringSearch.run = async () => { during = await call(`orders/${id}/cancel`, customer, reason); };
    try {
      await call(`orders/${id}/refuse-match`, customer, { packageId: first!.pkg });
    } finally {
      duringSearch.run = async () => {};
    }
    expect([during?.status, during?.body.code]).toEqual([409, 'ORDER_CHANGED']);
    expect((await read(id)).status).toBe(OrderStatus.matching);
    expect((await call(`orders/${id}/cancel`, customer, reason)).status).toBe(200);
    const after = await read(id);
    expect(after.status).toBe(OrderStatus.cancelled);
    expect(after.matchAttempts.filter(({ status }) => status === 'invited')).toEqual([]);
  });

  it('invites other businesses, or says that nobody was found, and the request can be cancelled', async () => {
    const mixed = await catalog([BookingMode.direct_booking, BookingMode.quote_first]);
    const [first, second] = mixed.businesses as [Business, Business];
    const invited = await order(mixed.id, OrderStatus.matched, first);
    await attempt(invited.id, first, MatchAttemptStatus.matched);
    expect((await call(`orders/${invited.id}/refuse-match`, customer, { packageId: first.pkg })).body.order.status).toBe('matching');
    expect((await read(invited.id)).matchAttempts.map(({ workspaceId, status }) => [workspaceId, status]).sort())
      .toEqual([[first.workspace, 'superseded'], [second.workspace, 'invited']].sort());

    const alone = await catalog([BookingMode.direct_booking]);
    // An invitation would bring this package of the refused business back.
    await addPackage(alone.id, alone.businesses[0]!, BookingMode.quote_first);
    const { id } = await order(alone.id, OrderStatus.matched, alone.businesses[0]);
    await attempt(id, alone.businesses[0]!, MatchAttemptStatus.matched);
    expect((await call(`orders/${id}/refuse-match`, customer, { packageId: alone.businesses[0]!.pkg })).status).toBe(200);
    expect(await read(id)).toMatchObject({ status: OrderStatus.submitted, matchedWorkspaceId: null, lastSubmitMatchOutcome: 'no_eligible_providers' });
    expect((await read(id)).matchAttempts.map(({ status }) => status)).toEqual(['superseded', 'superseded']);
    expect((await call(`orders/${id}/cancel`, customer, reason)).status).toBe(200);
  });
});
