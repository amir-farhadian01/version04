// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import crypto from 'crypto';
import express from 'express';
import request from 'supertest';
import { BookingMode, MatchAttemptStatus, OrderStatus } from '@prisma/client';
import prisma from '../../lib/db.js';
import adminOrdersRoutes from '../adminOrders.js';
import contractRoutes from '../orderContracts.js';
import ordersRoutes from '../orders.js';
import staffScheduleRoutes from '../staffSchedule.js';
import workspacesRoutes from '../workspaces.js';
import { signAccessToken } from '../../lib/jwt.js';
import { expireMatchingWindows } from '../../scripts/matchingWindowExpiry.js';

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

const suffix = `rebook-${Date.now()}`;
const app = express();
app.use(express.json());
app.use('/api/admin/orders', adminOrdersRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/staff', staffScheduleRoutes);
app.use('/api/workspaces', workspacesRoutes);
app.use('/api/orders/:orderId/contracts', contractRoutes);

describePostgres('Booking again and changing the time (PostgreSQL, opt-in disposable target only)', () => {
  const customer = crypto.randomUUID();
  type Id = ReturnType<typeof crypto.randomUUID>;
  type Business = { owner: Id; workspace: string; pkg: string };

  const token = (userId: string) =>
    `Bearer ${signAccessToken({ userId, role: userId === customer ? 'customer' : 'provider', email: `${userId}@example.invalid` })}`;
  const call = (path: string, userId: string, body: object = {}) =>
    request(app).post(`/api/orders/${path}`).set('Authorization', token(userId)).send(body);
  const get = (path: string, userId = customer) => request(app).get(`/api/orders/${path}`).set('Authorization', token(userId));
  const read = (id: string) => prisma.order.findUniqueOrThrow({
    where: { id }, include: { jobRecord: true, matchAttempts: true, sessions: true, timeProposals: { orderBy: { createdAt: 'asc' } } },
  });
  const user = (id: string, role: 'customer' | 'provider') => prisma.user.create({ data: {
    id, email: `${id}@example.invalid`, normalizedEmail: `${id}@example.invalid`, password: 'synthetic', role,
    isVerified: true, status: 'active', onboardingInterests: [],
  } });

  /** A service of its own for each test. The first business is the most expensive one. */
  const catalog = async (modes: BookingMode[], maxDailyBookings = 5) => {
    const name = `${suffix}-${crypto.randomUUID()}`;
    const { id } = await prisma.serviceCatalog.create({ data: { id: crypto.randomUUID(), name, category: 'test', slug: name } });
    const businesses: Business[] = [];
    for (const [index, bookingMode] of modes.entries()) {
      const owner = crypto.randomUUID();
      await user(owner, 'provider');
      const workspace = (await prisma.company.create({ data: {
        ownerId: owner, name: `Business ${index}`, slug: `${name}-${index}`, kycStatus: 'verified', location: { lat: 43.7, lng: -79.4 },
      } })).id;
      const pkg = await prisma.providerServicePackage.create({ data: {
        id: crypto.randomUUID(),
        providerId: owner, workspaceId: workspace, serviceCatalogId: id, name: 'Package', finalPrice: 900 - index * 400, bookingMode, maxDailyBookings,
      } });
      businesses.push({ owner, workspace, pkg: pkg.id });
    }
    return { id, businesses, first: businesses[0]!, second: businesses[1]! };
  };
  const order = (catalogId: string, status: OrderStatus, business?: Business, more: object = {}) => prisma.order.create({ data: {
    customerId: customer, serviceCatalogId: catalogId, schemaSnapshot: {}, answers: {}, photos: [],
    description: 'A synthetic request for the same work.', scheduleFlexibility: 'asap', address: 'Synthetic address',
    locationLat: 43.7, locationLng: -79.4, status, phase: 'order',
    ...(business ? { matchedProviderId: business.owner, matchedWorkspaceId: business.workspace, matchedPackageId: business.pkg } : {}),
    ...(status === OrderStatus.contracted ? { jobRecord: { create: { status: 'scheduled' } } } : {}),
    ...more,
  } });
  const at = (scheduledAt: Date) => ({ scheduleFlexibility: 'specific', scheduledAt });
  const reason = { reason: 'The date does not work' };
  const notified = (userId: string, id: string, type: string) =>
    prisma.notification.findMany({ where: { userId, type, link: `/orders/${id}` } });

  beforeAll(async () => { await user(customer, 'customer'); });
  afterAll(async () => { await prisma.$disconnect(); });

  describe('two customers who have not confirmed', () => {
    it('do not block each other, and only the first to confirm gets the time', async () => {
      const { id: catalogId, first } = await catalog([BookingMode.quote_first], 1);
      for (let round = 0; round < 4; round++) {
        const time = at(new Date(Date.UTC(2032, 1, 1 + round, 15)));
        const pair = await Promise.all([0, 1].map(() => order(catalogId, OrderStatus.matched, first, time)));
        const answers = await Promise.all(pair.map(({ id }) => call(`${id}/confirm-booking`, customer, { packageId: first.pkg })));
        expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
        const late = answers.findIndex(({ status }) => status === 409);
        expect(answers[late]!.body.code).toBe('CAPACITY_EXCEEDED');
        expect((await call(`${pair[late]!.id}/cancel`, customer, reason)).status).toBe(200);
      }
    });

    it('leave room for a walk-in, which a confirmed booking does not', async () => {
      const { id: serviceCatalogId, first } = await catalog([BookingMode.quote_first], 1);
      const today = at(new Date());
      await prisma.businessHours.create({ data: {
        workspaceId: first.workspace, dayOfWeek: new Date().getUTCDay(), openTime: '00:00', closeTime: '24:00',
      } });
      const walkIn = () => call('walk-in', customer, {
        providerId: first.owner, packageId: first.pkg, serviceCatalogId,
        description: 'A synthetic walk-in at the front desk.', addressId: crypto.randomUUID(),
      });
      await order(serviceCatalogId, OrderStatus.matched, first, today);
      expect((await walkIn()).status).toBe(201);
      expect((await walkIn()).body.code).toBe('CAPACITY_EXCEEDED');
    });
  });

  describe('the business that the customer chose', () => {
    const { direct_booking: direct, quote_first: offer } = BookingMode;
    const choose = async (catalogId: string, packageId: unknown, body: object = {}) => {
      const { id } = await order(catalogId, OrderStatus.draft);
      const sent = await call(`draft/${id}/submit`, customer, { packageId, ...body });
      expect(sent.status).toBe(200);
      return { id, saved: await read(id) };
    };
    const decline = async (business: Business, orderId: string) => {
      const attempt = (await read(orderId)).matchAttempts.find(({ workspaceId }) => workspaceId === business.workspace)!;
      return request(app).post(`/api/workspaces/${business.workspace}/inbox/${attempt.id}/decline`)
        .set('Authorization', token(business.owner)).send({ reason: 'No time this week' });
    };
    const askedFirst = async (id: string) => (await get(id)).body.rebookedFrom;
    const told = (id: string) => notified(customer, id, 'order_chosen_unavailable');

    it('is found first, although another one is cheaper', async () => {
      const { id: catalogId, first, second } = await catalog([direct, direct]);
      expect((await choose(catalogId, undefined)).saved.matchedPackageId).toBe(second.pkg);
      const { id, saved } = await choose(catalogId, first.pkg);
      expect(saved).toMatchObject({ status: OrderStatus.matched, matchedPackageId: first.pkg });
      expect(await askedFirst(id)).toEqual({ businessName: 'Business 0', asked: true, waiting: false, turnedDown: false });
      // Another business that is asked later does not read whom the customer wanted.
      expect((await decline(first, id)).body.reMatched).toBe(true);
      expect((await read(id)).matchedPackageId).toBe(second.pkg);
      expect((await get(id, second.owner)).body).toMatchObject({ id, customerPicks: null });
      expect(await askedFirst(id)).toEqual({ businessName: 'Business 0', asked: true, waiting: false, turnedDown: true });
      expect(await told(id)).toHaveLength(1);
    });

    it('gives way to another one when it is full, and the customer is told', async () => {
      const { id: catalogId, first, second } = await catalog([direct, direct], 1);
      const day = new Date('2033-04-04T15:00:00Z');
      await order(catalogId, OrderStatus.contracted, first, at(day));
      const { id, saved } = await choose(catalogId, first.pkg, { scheduleFlexibility: 'specific', scheduledAt: day.toISOString() });
      expect(saved.matchedPackageId).toBe(second.pkg);
      expect(await askedFirst(id)).toMatchObject({ businessName: 'Business 0', asked: false });
    });

    it('is not waited for when it has no room, and businesses that send offers are asked too', async () => {
      const day = new Date('2033-05-05T15:00:00Z');
      const time = { scheduleFlexibility: 'specific', scheduledAt: day.toISOString() };
      const offers = await catalog([offer, offer], 1);
      // Its own customer has this time.
      const own = await prisma.workspaceCustomer.create({ data: { workspaceId: offers.first.workspace, name: 'Own' } });
      await prisma.staffSlotBlock.create({ data: {
        staffId: offers.first.owner, workspaceId: offers.first.workspace, workspaceCustomerId: own.id, startAt: day, endAt: new Date(+day + 3_600_000),
      } });
      expect((await choose(offers.id, offers.first.pkg, time)).saved.matchAttempts.map(({ packageId }) => packageId)).toEqual([offers.second.pkg]);

      const mixed = await catalog([direct, offer], 1);
      await order(mixed.id, OrderStatus.contracted, mixed.first, at(day));
      const { saved } = await choose(mixed.id, mixed.first.pkg, time);
      expect(saved.matchAttempts.map(({ packageId }) => packageId)).toEqual([mixed.second.pkg]);

      const alone = await catalog([direct], 1);
      await order(alone.id, OrderStatus.contracted, alone.first, at(day));
      const draft = await order(alone.id, OrderStatus.draft);
      const sent = await call(`draft/${draft.id}/submit`, customer, { packageId: alone.first.pkg, ...time });
      expect([sent.status, sent.body.code, sent.body.orderSaved]).toEqual([409, 'CAPACITY_EXCEEDED', true]);
    });

    it('is invited alone when it sends offers, and the others only after its no', async () => {
      const { id: catalogId, businesses, first } = await catalog([offer, offer, offer, direct]);
      const { id, saved } = await choose(catalogId, first.pkg);
      expect(saved.status).toBe(OrderStatus.matching);
      expect(saved.matchAttempts.map(({ packageId }) => packageId)).toEqual([first.pkg]);
      expect(await prisma.notification.count({ where: { userId: businesses[3]!.owner } })).toBe(0);
      expect(await askedFirst(id)).toMatchObject({ waiting: true });
      // Its other package for the same service does not come back as another business.
      await prisma.providerServicePackage.create({ data: {
        providerId: first.owner, workspaceId: first.workspace, serviceCatalogId: catalogId, name: 'Cheaper', finalPrice: 1, bookingMode: direct,
      } });
      // The page of the business answers here; the inbox route is tried above.
      expect((await call(`${id}/accept-invite`, first.owner, { accepted: false, declineReason: 'No time this week' })).status).toBe(200);
      expect((await read(id)).matchedPackageId).toBe(businesses[3]!.pkg);
      expect(await told(id)).toHaveLength(1);
    });

    it('that does not answer in time makes room for the others, who get a full window', async () => {
      const { id: catalogId, businesses, first } = await catalog([offer, offer, offer]);
      const { id } = await choose(catalogId, first.pkg);
      expect(+(await read(id)).matchAttempts[0]!.expiresAt!).toBeLessThan(Date.now() + 12.1 * 3_600_000);
      const past = new Date(Date.now() - 1000);
      await prisma.offerMatchAttempt.updateMany({ where: { offerId: id }, data: { expiresAt: past } });
      await prisma.order.update({ where: { id }, data: { matchingExpiresAt: past } });
      await Promise.all([expireMatchingWindows(), get(`${id}/candidates`), get(`${id}/candidates`)]);
      expect((await read(id)).status).toBe(OrderStatus.matching);
      const open = (await read(id)).matchAttempts.filter(({ status }) => status === MatchAttemptStatus.invited);
      expect(open.map(({ packageId }) => packageId).sort()).toEqual([businesses[1]!.pkg, businesses[2]!.pkg].sort());
      expect(open.every(({ expiresAt }) => +expiresAt! > Date.now() + 3_600_000)).toBe(true);
      expect(await told(id)).toHaveLength(1);
      expect(await askedFirst(id)).toMatchObject({ turnedDown: true });
    });

    it('is left behind by the timer too, also when an earlier search broke off', async () => {
      const { id: catalogId, second, first } = await catalog([offer, offer]);
      const past = new Date(Date.now() - 3_600_000);
      for (const attempt of [{ expiresAt: past }, { status: MatchAttemptStatus.expired, respondedAt: past }]) {
        const { id } = await choose(catalogId, first.pkg);
        await prisma.offerMatchAttempt.updateMany({ where: { offerId: id }, data: attempt });
        await prisma.order.update({ where: { id }, data: { matchingExpiresAt: past } });
        await expireMatchingWindows();
        const { status, matchAttempts } = await read(id);
        expect(status).toBe(OrderStatus.matching);
        expect(matchAttempts.filter((one) => one.status === 'invited').map(({ packageId }) => packageId)).toEqual([second.pkg]);
        // The others had their time as well: now the request ends.
        await prisma.offerMatchAttempt.updateMany({ where: { offerId: id }, data: { expiresAt: past } });
        await prisma.order.update({ where: { id }, data: { matchingExpiresAt: past } });
        await expireMatchingWindows();
        expect((await read(id)).status).toBe(OrderStatus.expired);
      }
    });

    it('is not invited later or with another package while it is full', async () => {
      const { id: catalogId, businesses, first, second } = await catalog([offer, offer, offer], 1);
      const other = await prisma.providerServicePackage.create({ data: {
        providerId: first.owner, workspaceId: first.workspace, serviceCatalogId: catalogId, name: 'Other', finalPrice: 1, bookingMode: offer, maxDailyBookings: 1,
      } });
      const day = new Date('2033-06-06T15:00:00Z');
      await order(catalogId, OrderStatus.contracted, first, at(day));
      for (const packageId of [first.pkg, other.id]) {
        const { id } = await choose(catalogId, packageId, { scheduleFlexibility: 'specific', scheduledAt: day.toISOString() });
        const invited = async () => (await read(id)).matchAttempts.map(({ workspaceId }) => workspaceId).sort();
        const others = [second.workspace, businesses[2]!.workspace].sort();
        expect(await invited()).toEqual(others);
        // A no and a silence each look for a replacement.
        expect((await decline(second, id)).status).toBe(200);
        await prisma.offerMatchAttempt.updateMany({ where: { offerId: id, status: 'invited' }, data: { expiresAt: new Date(Date.now() - 1000) } });
        await get(`${id}/candidates`);
        expect(await invited()).toEqual(others);
        expect(await askedFirst(id)).toMatchObject({ asked: false, waiting: false, turnedDown: false });
        expect((await get(id, first.owner)).status).toBe(403);
      }
    });

    it.each(['accept-invite', 'accept', 'acknowledge'])('leaves the customer time to choose when it accepts at the last moment: %s', async (route) => {
      const { id: catalogId, first } = await catalog([offer]);
      const { id, saved } = await choose(catalogId, first.pkg);
      await prisma.order.update({ where: { id }, data: { matchingExpiresAt: new Date(Date.now() + 1000) } });
      const answer = route === 'accept-invite'
        ? await call(`${id}/accept-invite`, first.owner, { accepted: true })
        : await request(app).post(`/api/workspaces/${first.workspace}/inbox/${saved.matchAttempts[0]!.id}/${route}`).set('Authorization', token(first.owner)).send({});
      expect(answer.status).toBe(200);
      expect(+(await read(id)).matchingExpiresAt!).toBeGreaterThan(Date.now() + 23 * 3_600_000);
    });

    it('does not come back with another package when a later business says no', async () => {
      const { id: catalogId, first, second } = await catalog([direct, direct]);
      await prisma.providerServicePackage.create({ data: {
        providerId: first.owner, workspaceId: first.workspace, serviceCatalogId: catalogId, name: 'Other', finalPrice: 2000, bookingMode: direct,
      } });
      const { id } = await choose(catalogId, first.pkg);
      await decline(first, id);
      expect((await read(id)).matchedPackageId).toBe(second.pkg);
      expect((await decline(second, id)).body.reMatched).toBe(false);
      expect((await read(id)).matchedPackageId).toBeNull();
    });

    it('is ignored when the package is of another service or unknown', async () => {
      const other = await catalog([direct]);
      const { id: catalogId, first } = await catalog([direct]);
      for (const packageId of [other.first.pkg, 'nothing', { bad: true }, null]) {
        const { id, saved } = await choose(catalogId, packageId);
        expect(saved.matchedPackageId).toBe(first.pkg);
        expect(await askedFirst(id)).toBeNull();
      }
    });
  });

  describe('booking again', () => {
    const again = async (originalId: string, body: object = {}) => {
      const draft = await call(`${originalId}/reorder`, customer);
      expect(draft.status).toBe(201);
      const id = draft.body.data.id as string;
      const sent = await call(`draft/${id}/submit`, customer, body);
      expect(sent.status).toBe(200);
      return { id, sent: sent.body, saved: await read(id) };
    };

    it('asks the earlier business first, without its old price, contract or payment', async () => {
      const { id: catalogId, first } = await catalog([BookingMode.direct_booking, BookingMode.direct_booking]);
      const original = await order(catalogId, OrderStatus.completed, first, { budget: 100 });
      const prefill = await get(`${original.id}/rebooking`);
      expect(prefill.body).toMatchObject({
        description: original.description, address: original.address,
        business: { name: 'Business 0', askedFirst: true, package: { price: 900 } },
      });

      const { id, sent, saved } = await again(original.id);
      expect(sent.matchOutcome.mode).toBe('auto_matched');
      expect(saved).toMatchObject({
        status: OrderStatus.matched, matchedPackageId: first.pkg, originalOrderId: original.id, budget: null, scheduledAt: null,
      });
      expect((await get(id)).body.rebookedFrom).toEqual({ businessName: 'Business 0', asked: true, waiting: false, turnedDown: false });
    });

    it('goes to another business when the earlier one is not bookable or is full', async () => {
      const { id: catalogId, first, second } = await catalog([BookingMode.direct_booking, BookingMode.direct_booking], 1);
      const original = await order(catalogId, OrderStatus.cancelled, first);
      const day = new Date('2033-03-03T15:00:00Z');
      await order(catalogId, OrderStatus.contracted, first, at(day));
      const full = await again(original.id, { scheduleFlexibility: 'specific', scheduledAt: day.toISOString() });
      expect(full.saved).toMatchObject({ status: OrderStatus.matched, matchedPackageId: second.pkg });

      await prisma.providerServicePackage.update({ where: { id: first.pkg }, data: { archivedAt: new Date() } });
      expect((await get(`${original.id}/rebooking`)).body.business).toEqual({ name: 'Business 0', askedFirst: false, package: null });
      const { id, saved } = await again(original.id);
      expect(saved.matchedPackageId).toBe(second.pkg);
      expect((await get(id)).body.rebookedFrom).toEqual({ businessName: 'Business 0', asked: false, waiting: false, turnedDown: false });
    });

    it('sends an older draft that still names its business', async () => {
      const { id: catalogId, first } = await catalog([BookingMode.direct_booking]);
      const original = await order(catalogId, OrderStatus.completed, first);
      const old = await order(catalogId, OrderStatus.draft, first, { originalOrderId: original.id });
      const sent = await call(`draft/${old.id}/submit`, customer);
      expect(sent.body.matchOutcome.mode).toBe('auto_matched');
      expect((await read(old.id)).status).toBe(OrderStatus.matched);
    });

    it('keeps its draft apart from a new request, and reuses it', async () => {
      const { id: catalogId, first } = await catalog([BookingMode.direct_booking]);
      const original = await order(catalogId, OrderStatus.completed, first);
      const draft = (await call(`${original.id}/reorder`, customer)).body.data.id;
      const fresh = await call('draft', customer, { serviceCatalogId: catalogId, entryPoint: 'wizard', prefill: {} });
      expect(fresh.body.id).not.toBe(draft);
      expect((await call(`${original.id}/reorder`, customer)).body.data.id).toBe(draft);
    });
  });

  describe('changing the time', () => {
    // Always in the coming year, because a proposal further away is refused.
    const day = (days: number, hour: number, minute = 0) => {
      const now = new Date();
      return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 60 + days, hour, minute));
    };
    const from = day(0, 15);
    const to = day(2, 17, 30);
    const propose = async (id: string, who: string, startAt = to) => {
      const answer = await call(`${id}/time-proposals`, who, { startAt: startAt.toISOString() });
      expect(answer.status).toBe(201);
      return answer.body.order.timeProposal.id as string;
    };
    const answer = (id: string, proposal: string, what: string, who: string) => call(`${id}/time-proposals/${proposal}/${what}`, who);

    it('moves the booking and its plan only when the other side accepts', async () => {
      const { id: catalogId, first, second } = await catalog([BookingMode.quote_first, BookingMode.quote_first], 1);
      const { id } = await order(catalogId, OrderStatus.contracted, first, at(from));
      const staff = { staffId: first.owner, workspaceId: first.workspace };
      const hour = (start: Date, more = 0) => ({ startAt: new Date(+start + more), endAt: new Date(+start + more + 3_600_000) });
      await prisma.orderSession.create({ data: { orderId: id, sessionIndex: 1, status: 'scheduled', scheduledAt: from } });
      await prisma.staffSlotBlock.create({ data: { ...staff, orderId: id, ...hour(from) } });

      const proposal = await propose(id, customer);
      expect(await read(id)).toMatchObject({ scheduledAt: from, timeProposals: [{ status: 'open', proposedBy: 'customer' }] });
      expect(await notified(first.owner, id, 'booking_time_proposed')).toHaveLength(1);
      expect((await get('provider/me', first.owner)).body.items[0].timeProposal).toMatchObject({ id: proposal, status: 'open' });
      expect((await answer(id, proposal, 'accept', customer)).status).toBe(403);
      expect((await answer(id, proposal, 'accept', second.owner)).status).toBe(404);

      expect((await answer(id, proposal, 'accept', first.owner)).body).toMatchObject({ planReleased: false });
      expect(await read(id)).toMatchObject({
        status: OrderStatus.contracted, scheduledAt: to, jobRecord: { scheduledStartAt: to },
        sessions: [{ scheduledAt: to }], timeProposals: [{ status: 'accepted' }],
      });
      expect(await prisma.staffSlotBlock.findMany({ where: { orderId: id } })).toMatchObject([hour(to)]);
      for (const who of [customer, first.owner]) expect(await notified(who, id, 'booking_time_accepted')).toHaveLength(1);

      // Somebody of the team is busy at the next time: that reservation is released.
      const next = day(4, 9);
      await prisma.staffSlotBlock.create({ data: { ...staff, reason: 'leave', ...hour(next, 1_800_000) } });
      expect((await answer(id, await propose(id, first.owner, next), 'accept', customer)).status).toBe(200);
      expect(await prisma.staffSlotBlock.count({ where: { orderId: id } })).toBe(0);
      expect((await notified(first.owner, id, 'booking_time_accepted')).filter(({ message }) => /released/.test(message))).toHaveLength(1);
      expect((await notified(customer, id, 'booking_time_accepted')).filter(({ message }) => /released/.test(message))).toEqual([]);
    });

    it('keeps the time after a refusal or a withdrawal, with one open proposal at a time', async () => {
      const { id: catalogId, first } = await catalog([BookingMode.quote_first]);
      const { id } = await order(catalogId, OrderStatus.contracted, first, at(from));
      const declined = await propose(id, first.owner);
      expect((await answer(id, declined, 'withdraw', customer)).status).toBe(403);
      expect((await answer(id, declined, 'decline', customer)).status).toBe(200);
      expect((await answer(id, declined, 'accept', customer)).body.code).toBe('PROPOSAL_CLOSED');

      const both = await Promise.all([customer, first.owner].map((who) =>
        call(`${id}/time-proposals`, who, { startAt: to.toISOString() })));
      expect(both.map(({ status }) => status).sort()).toEqual([201, 409]);
      const [, open] = (await read(id)).timeProposals;
      const proposer = open!.proposedBy === 'customer' ? customer : first.owner;
      expect((await answer(id, open!.id, 'withdraw', proposer)).status).toBe(200);
      expect(await read(id)).toMatchObject({ scheduledAt: from, timeProposals: [{ status: 'declined' }, { status: 'withdrawn' }] });
    });

    it('refuses a full time and leaves the proposal open', async () => {
      const { id: catalogId, first } = await catalog([BookingMode.quote_first], 1);
      await order(catalogId, OrderStatus.contracted, first, at(to));
      const { id } = await order(catalogId, OrderStatus.contracted, first, at(from));
      const proposal = await propose(id, customer);
      expect((await answer(id, proposal, 'accept', first.owner)).body.code).toBe('CAPACITY_EXCEEDED');
      expect(await read(id)).toMatchObject({ scheduledAt: from, timeProposals: [{ status: 'open' }] });
    });

    it('gives one free time to only one of two bookings', async () => {
      const { id: catalogId, first } = await catalog([BookingMode.quote_first], 1);
      for (let round = 0; round < 4; round++) {
        const free = day(40 + round, 15);
        const pair = await Promise.all([1, 2].map((month) =>
          order(catalogId, OrderStatus.contracted, first, at(day(50 + 10 * month + round, 15)))));
        const proposals = await Promise.all(pair.map(({ id }) => propose(id, customer, free)));
        const answers = await Promise.all(pair.map(({ id }, i) => answer(id, proposals[i]!, 'accept', first.owner)));
        expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
      }
    });

    it('plans the time of one person only once, also at the same moment', async () => {
      const { first } = await catalog([BookingMode.quote_first]);
      await prisma.companyUser.create({ data: { companyId: first.workspace, userId: first.owner, role: 'owner' } });
      const leave = () => request(app).post(`/api/staff/workspaces/${first.workspace}/staff/${first.owner}/block-slot`)
        .set('Authorization', token(first.owner)).send({ startAt: from.toISOString(), endAt: to.toISOString(), reason: 'Leave' });
      const answers = await Promise.all([leave(), leave(), leave()]);
      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
    });

    it('ends with a cancellation or the start of the work, also at the same moment', async () => {
      const { id: catalogId, first } = await catalog([BookingMode.quote_first], 20);
      for (let round = 0; round < 6; round++) {
        for (const [path, status] of [['cancel', OrderStatus.cancelled], ['start-job', OrderStatus.in_progress]] as const) {
          const { id } = await order(catalogId, OrderStatus.contracted, first, at(from));
          const proposal = await propose(id, customer);
          const [accepted, ended] = await Promise.all([
            answer(id, proposal, 'accept', first.owner), call(`${id}/${path}`, first.owner, path === 'cancel' ? reason : {}),
          ]);
          const after = await read(id);
          expect([accepted.status, ended.status]).toContain(200);
          expect(after.status).toBe(ended.status === 200 ? status : OrderStatus.contracted);
          expect(after.timeProposals[0]!.status).toBe(accepted.status === 200 ? 'accepted' : 'closed');
          expect(after.scheduledAt).toEqual(accepted.status === 200 ? to : from);
          expect((await call(`${id}/time-proposals`, customer, { startAt: day(31, 15).toISOString() })).status)
            .toBe(ended.status === 200 ? 409 : 201);
        }
      }
    });

    it('ends when the order gets another business', async () => {
      const { id: catalogId, first, second } = await catalog([BookingMode.quote_first, BookingMode.quote_first]);
      for (const way of ['confirm', 'contract']) {
        const { id } = await order(catalogId, OrderStatus.contracted, first, at(from));
        const proposal = await propose(id, first.owner);
        // An admin gives the order to another business.
        await prisma.order.update({ where: { id }, data: {
          status: OrderStatus.matched, matchedProviderId: second.owner, matchedWorkspaceId: second.workspace, matchedPackageId: second.pkg,
          scheduledAt: new Date(+from + (way === 'confirm' ? 0 : 86_400_000)),
        } });
        if (way === 'confirm') {
          expect((await call(`${id}/confirm-booking`, customer, { packageId: second.pkg })).status).toBe(200);
        } else {
          const contract = await prisma.orderContract.create({ data: { orderId: id } });
          const version = await prisma.contractVersion.create({ data: {
            contractId: contract.id, versionNumber: 1, status: 'sent', title: 'Contract', termsMarkdown: '', sentAt: new Date(), sentById: second.owner,
            amount: 500, currency: 'CAD',
          } });
          await prisma.orderContract.update({ where: { id: contract.id }, data: { currentVersionId: version.id } });
          expect((await call(`${id}/contracts/${version.id}/approve`, customer)).status).toBe(200);
        }
        expect((await read(id)).timeProposals).toMatchObject([{ status: 'closed' }]);
        expect((await answer(id, proposal, 'accept', customer)).body.code).toBe('PROPOSAL_CLOSED');
      }
    });

    it('ends when an admin cancels the order', async () => {
      const { id: catalogId, first } = await catalog([BookingMode.quote_first]);
      const { id } = await order(catalogId, OrderStatus.contracted, first, at(from));
      const proposal = await propose(id, customer);
      // An admin can cancel only an order that is open again.
      await prisma.order.update({ where: { id }, data: { status: OrderStatus.submitted } });
      const admin = crypto.randomUUID();
      await prisma.user.create({ data: {
        id: admin, email: `${admin}@example.invalid`, normalizedEmail: `${admin}@example.invalid`, password: 'synthetic', role: 'owner',
        isVerified: true, status: 'active', onboardingInterests: [],
      } });
      const cancelled = await request(app).post(`/api/admin/orders/${id}/cancel`)
        .set('Authorization', `Bearer ${signAccessToken({ userId: admin, role: 'owner', email: `${admin}@example.invalid` })}`).send(reason);
      expect(cancelled.status).toBe(200);
      expect(await read(id)).toMatchObject({ status: 'cancelled', timeProposals: [{ id: proposal, status: 'closed' }] });
    });

    it('releases a plan that had no fixed time, instead of moving it by a wrong amount', async () => {
      const { id: catalogId, first } = await catalog([BookingMode.quote_first]);
      // Like a walk-in: `scheduledAt` is only the moment the order was made.
      const { id } = await order(catalogId, OrderStatus.contracted, first, { scheduledAt: from });
      await prisma.staffSlotBlock.create({ data: {
        staffId: first.owner, workspaceId: first.workspace, orderId: id, startAt: from, endAt: new Date(+from + 3_600_000),
      } });
      expect((await answer(id, await propose(id, customer), 'accept', first.owner)).body).toMatchObject({ planReleased: true });
      expect(await prisma.staffSlotBlock.count({ where: { orderId: id } })).toBe(0);
    });

    it('tells the business that a delivery offered to a driver did not move', async () => {
      const { id: catalogId, first } = await catalog([BookingMode.quote_first]);
      const { id } = await order(catalogId, OrderStatus.contracted, first, at(from));
      const driver = await prisma.businessDriver.create({ data: { companyId: first.workspace, userId: first.owner, engagementType: 'hourly' } });
      const term = await prisma.driverCompensationTermVersion.create({ data: {
        businessDriverId: driver.id, versionNumber: 1, currency: 'CAD', components: [], proposedById: first.owner,
      } });
      const fulfillment = await prisma.fulfillment.create({ data: {
        orderId: id, workspaceId: first.workspace, pickupAddressSnapshot: {}, dropoffAddressSnapshot: {}, createdById: first.owner,
      } });
      await prisma.deliveryAssignment.create({ data: {
        fulfillmentId: fulfillment.id, businessDriverId: driver.id, compensationTermId: term.id, offeredById: first.owner,
        plannedStartAt: from, plannedEndAt: new Date(+from + 3_600_000),
      } });
      expect((await answer(id, await propose(id, customer), 'accept', first.owner)).body).toMatchObject({ deliveryUnchanged: true });
    });

    it('takes a time within a year, and only a few proposals a day from one side', async () => {
      const { id: catalogId, first } = await catalog([BookingMode.quote_first]);
      const { id } = await order(catalogId, OrderStatus.contracted, first, at(from));
      const send = (userId: string, startAt: Date) => call(`${id}/time-proposals`, userId, { startAt: startAt.toISOString() });
      expect((await send(customer, new Date(Date.now() + 400 * 86_400_000))).body.code).toBe('TOO_FAR');
      for (let round = 0; round < 5; round += 1) {
        const sent = await send(customer, to);
        expect(sent.status).toBe(201);
        expect((await call(`${id}/time-proposals/${sent.body.order.timeProposal.id}/withdraw`, customer)).status).toBe(200);
      }
      const refused = await send(customer, to);
      expect([refused.status, refused.body.code]).toEqual([429, 'TOO_MANY_PROPOSALS']);
      expect((await send(first.owner, to)).status).toBe(201);
    });

    it('is only for a confirmed booking', async () => {
      const { id: catalogId, first } = await catalog([BookingMode.quote_first]);
      const { id } = await order(catalogId, OrderStatus.matched, first, at(from));
      await prisma.offerMatchAttempt.create({ data: {
        offerId: id, packageId: first.pkg, providerId: first.owner, workspaceId: first.workspace, status: MatchAttemptStatus.matched, score: 1,
      } });
      expect((await call(`${id}/time-proposals`, customer, { startAt: to.toISOString() })).body.code).toBe('BOOKING_NOT_CONFIRMED');
    });
  });
});
