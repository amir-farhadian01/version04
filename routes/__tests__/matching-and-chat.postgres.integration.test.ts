// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import crypto from 'crypto';
import express from 'express';
import request from 'supertest';
import { BookingMode, MatchAttemptStatus, OrderStatus, type Prisma } from '@prisma/client';
import prisma from '../../lib/db.js';
import { signAccessToken } from '../../lib/jwt.js';
import { autoMatchOffer, manualMatchOffer } from '../../lib/matching/orchestrator.js';
import { replaceAttempt, roundRobinInviteOffer } from '../../lib/matching/roundRobin.js';
import { OrderNotOpenError } from '../../lib/openOrder.js';
import { expireStaleAttempts, tellBusinessesOfRequest } from '../../lib/requestNotices.js';
import orderChatRoutes from '../orderChat.js';
import orderContractsRoutes from '../orderContracts.js';

const translate = vi.hoisted(() => vi.fn(async ({ text }: { text: string }) => ({ translatedText: `[fr] ${text}`, detectedSourceLang: 'en' })));
vi.mock('../../lib/chatTranslate.js', () => ({ translateText: translate }));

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

const app = express();
app.use(express.json());
app.use('/api/orders/:orderId/chat', orderChatRoutes);
app.use('/api/orders/:orderId/contracts', orderContractsRoutes);

describePostgres('Looking for a business, and the order chat (PostgreSQL, opt-in disposable target only)', () => {
  type Id = ReturnType<typeof crypto.randomUUID>;
  type Party = { provider: Id; workspace: string; pkg: string; catalog: string };
  const customer = crypto.randomUUID();
  const address = '12 Hidden Lane, Vancouver, BC V6B 1A1';

  const user = (id: Id, role: 'customer' | 'provider') => prisma.user.create({ data: {
    id, email: `${id}@example.invalid`, normalizedEmail: `${id}@example.invalid`, password: 'synthetic', role,
    isVerified: true, status: 'active', onboardingInterests: [],
  } });
  /** A service of its own for each test, so that a search finds only the business of that test. */
  const party = async (bookingMode: BookingMode): Promise<Party> => {
    const name = `search-${crypto.randomUUID()}`;
    const provider = crypto.randomUUID();
    await user(provider, 'provider');
    const catalog = (await prisma.serviceCatalog.create({ data: { name, category: 'test', slug: name } })).id;
    const workspace = (await prisma.company.create({ data: {
      ownerId: provider, name, slug: name, kycStatus: 'verified', location: { lat: 43.7, lng: -79.4 },
    } })).id;
    const pkg = (await prisma.providerServicePackage.create({ data: {
      providerId: provider, workspaceId: workspace, serviceCatalogId: catalog, name, finalPrice: 79, bookingMode, maxDailyBookings: 5,
    } })).id;
    return { provider, workspace, pkg, catalog };
  };
  const order = ({ catalog }: Party, status: OrderStatus, more: Partial<Prisma.OrderUncheckedCreateInput> = {}) => prisma.order.create({ data: {
    customerId: customer, serviceCatalogId: catalog, schemaSnapshot: {}, answers: {}, photos: [], description: 'A synthetic request.',
    scheduleFlexibility: 'asap', address, locationLat: 43.7, locationLng: -79.4, status, ...more,
  } });
  const read = (id: string) => prisma.order.findUniqueOrThrow({ where: { id }, include: { matchAttempts: true } });

  /** Runs `search` while `change` is written but not saved yet, and saves it once the search waits. */
  const during = async <T>(change: (tx: Prisma.TransactionClient) => Promise<unknown>, search: () => Promise<T>): Promise<PromiseSettledResult<T>> => {
    let result: Promise<PromiseSettledResult<T>[]> | undefined;
    await prisma.$transaction(async (tx) => {
      await change(tx);
      let ended = false;
      result = Promise.allSettled([search().finally(() => { ended = true; })]);
      await new Promise((resolve) => { setTimeout(resolve, 400); });
      expect(ended).toBe(false);
    });
    return (await result!)[0]!;
  };
  const cancel = (id: string) => (tx: Prisma.TransactionClient) => tx.order.update({ where: { id }, data: { status: OrderStatus.cancelled } });
  const suspend = ({ provider }: Party) => (tx: Prisma.TransactionClient) => tx.user.update({ where: { id: provider }, data: { status: 'suspended' } });

  beforeAll(async () => { await user(customer, 'customer'); });
  afterAll(async () => { await prisma.$disconnect(); });

  it('does not give a request to a business once it is cancelled', async () => {
    const [direct, quoting] = [await party(BookingMode.direct_booking), await party(BookingMode.quote_first)];
    const booked = await order(direct, OrderStatus.submitted);
    expect(await during(cancel(booked.id), () => autoMatchOffer(booked.id))).toMatchObject({ value: { matched: false, reason: 'order_changed' } });
    const invited = await order(quoting, OrderStatus.submitted);
    expect(await during(cancel(invited.id), () => roundRobinInviteOffer(invited.id))).toMatchObject({ value: { invitedCount: 0 } });
    const replaced = await order(quoting, OrderStatus.matching);
    expect(await during(cancel(replaced.id), () => replaceAttempt(replaced.id, 'other', new Date(Date.now() + 60_000)))).toMatchObject({ value: { reMatched: false } });
    // Nobody to ask: the search does not open the cancelled order again.
    const nobody = await order(await party(BookingMode.quote_first), OrderStatus.cancelled);
    expect((await autoMatchOffer(nobody.id)).matched).toBe(false);

    for (const { id } of [booked, invited, replaced, nobody]) {
      expect(await read(id)).toMatchObject({ status: OrderStatus.cancelled, matchedProviderId: null, autoMatchExhausted: false, matchAttempts: [] });
    }
  });

  it('checks at the last moment that the business may still be booked', async () => {
    const direct = await party(BookingMode.direct_booking);
    const quoting = await party(BookingMode.quote_first);
    const booked = await order(direct, OrderStatus.submitted);
    expect(await during(suspend(direct), () => autoMatchOffer(booked.id, { propagateErrors: true }))).toMatchObject({ value: { matched: false, reason: 'package_unavailable' } });
    expect(await read(booked.id)).toMatchObject({ status: OrderStatus.submitted, matchedProviderId: null, autoMatchExhausted: true, matchAttempts: [] });
    const invited = await order(quoting, OrderStatus.submitted);
    expect(await during(suspend(quoting), () => roundRobinInviteOffer(invited.id))).toMatchObject({ value: { invitedCount: 0 } });
    expect(await read(invited.id)).toMatchObject({ status: OrderStatus.submitted, autoMatchExhausted: true, matchAttempts: [] });
  });

  it('still books and invites a business that may be booked', async () => {
    const [direct, quoting] = [await party(BookingMode.direct_booking), await party(BookingMode.quote_first)];
    const booked = await order(direct, OrderStatus.submitted);
    expect((await autoMatchOffer(booked.id)).matched).toBe(true);
    expect(await read(booked.id)).toMatchObject({ status: OrderStatus.matched, matchedProviderId: direct.provider });
    const invited = await order(quoting, OrderStatus.submitted);
    expect((await roundRobinInviteOffer(invited.id)).invitedCount).toBe(1);
    const replaced = await order(quoting, OrderStatus.matching);
    expect((await replaceAttempt(replaced.id, 'other', new Date(Date.now() + 60_000))).reMatched).toBe(true);
    expect((await read(replaced.id)).matchAttempts).toMatchObject([{ status: MatchAttemptStatus.invited, packageId: quoting.pkg }]);
  });

  it('tells an invited business and its team once, not its clients, and nobody after a cancellation', async () => {
    const business = await party(BookingMode.quote_first);
    const [staff, client] = [crypto.randomUUID(), crypto.randomUUID()];
    for (const [id, role] of [[staff, 'staff'], [client, 'client']] as const) {
      await user(id, 'customer');
      await prisma.companyUser.create({ data: { companyId: business.workspace, userId: id, role } });
    }
    const told = async (id: string) => (await prisma.notification.findMany({ where: { link: { endsWith: `order=${id}` } } })).map(({ userId }) => userId).sort();
    const { id } = await order(business, OrderStatus.submitted);
    await roundRobinInviteOffer(id);
    await Promise.all([tellBusinessesOfRequest(id), tellBusinessesOfRequest(id)]);
    expect(await told(id)).toEqual([business.provider, staff].sort());

    // An invitation that ran out goes to the next business, which is told as well.
    const next = await party(BookingMode.quote_first);
    await prisma.providerServicePackage.update({ where: { id: next.pkg }, data: { serviceCatalogId: business.catalog } });
    await prisma.offerMatchAttempt.updateMany({ where: { offerId: id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await expireStaleAttempts(id)).toEqual({ expiredCount: 1, replaced: 1, chosenExpired: false });
    expect(await told(id)).toEqual([business.provider, staff, next.provider].sort());

    const cancelled = await order(business, OrderStatus.submitted);
    await roundRobinInviteOffer(cancelled.id);
    await prisma.order.update({ where: { id: cancelled.id }, data: { status: OrderStatus.cancelled } });
    await tellBusinessesOfRequest(cancelled.id);
    expect(await told(cancelled.id)).toEqual([]);
  });

  it('invites a business once when two searches run together', async () => {
    const quoting = await party(BookingMode.quote_first);
    const { id } = await order(quoting, OrderStatus.submitted);
    const both = await Promise.all([roundRobinInviteOffer(id), roundRobinInviteOffer(id)]);
    expect(both.map(({ invitedCount }) => invitedCount).sort()).toEqual([0, 1]);
    expect(await read(id)).toMatchObject({ status: OrderStatus.matching, autoMatchExhausted: false, matchAttempts: [{ packageId: quoting.pkg }] });
  });

  it('does not let an admin match an order that is paid at the same moment', async () => {
    const business = await party(BookingMode.quote_first);
    const { id } = await order(business, OrderStatus.contracted, {
      matchedProviderId: business.provider, matchedWorkspaceId: business.workspace, matchedPackageId: business.pkg,
    });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = await during((tx) => tx.order.update({ where: { id }, data: { status: OrderStatus.paid } }), () => manualMatchOffer(id, business.pkg, business.provider));
    log.mockRestore();
    expect(result).toMatchObject({ status: 'rejected', reason: expect.any(OrderNotOpenError) });
    expect(await read(id)).toMatchObject({ status: OrderStatus.paid, matchAttempts: [] });
  });

  it('hides the contact details of the customer in the chat until the business is chosen', async () => {
    const business = await party(BookingMode.quote_first);
    const invitedOrder = await order(business, OrderStatus.matching);
    await prisma.offerMatchAttempt.create({ data: {
      offerId: invitedOrder.id, packageId: business.pkg, providerId: business.provider, workspaceId: business.workspace,
      status: MatchAttemptStatus.invited, score: 1, expiresAt: new Date(Date.now() + 3_600_000),
    } });
    const matchedOrder = await order(business, OrderStatus.matched, {
      matchedProviderId: business.provider, matchedWorkspaceId: business.workspace, matchedPackageId: business.pkg,
    });
    const text = 'Call 604-555-0142 or write to me@example.invalid. I live at 12 Hidden Lane. The car is red.';
    const messages: Record<string, string> = {};
    for (const { id } of [invitedOrder, matchedOrder]) {
      const thread = await prisma.orderChatThread.create({ data: { orderId: id, customerId: customer, providerId: business.provider } });
      messages[id] = (await prisma.orderChatMessage.create({ data: {
        threadId: thread.id, senderId: customer, senderRole: 'customer', originalText: text, displayText: text, translatedText: text, targetLang: 'fr', metadata: { moderationReview: { internalNote: 'Caller 604-555-0142' } },
      } })).id;
    }
    const call = (method: 'get' | 'post', path: string, userId: string) => request(app)[method](`/api/orders/${path}`)
      .set('Authorization', `Bearer ${signAccessToken({ userId, role: userId === customer ? 'customer' : 'provider', email: `${userId}@example.invalid` })}`);
    const secrets = ['604-555-0142', 'me@example.invalid', '12 Hidden Lane', customer];
    const hasSecret = (body: unknown) => secrets.filter((secret) => JSON.stringify(body).includes(secret));

    for (const path of [`${invitedOrder.id}/chat/thread`, `${invitedOrder.id}/chat/messages`, `${matchedOrder.id}/chat/thread`, `${matchedOrder.id}/chat/messages`, `${matchedOrder.id}/contracts/context`]) {
      const response = await call('get', path, business.provider);
      expect([path, response.status, hasSecret(response.body)]).toEqual([path, 200, []]);
      expect(JSON.stringify(response.body)).toContain('The car is red.');
    }
    const translated = await call('post', `${matchedOrder.id}/chat/messages/${messages[matchedOrder.id]}/translate`, business.provider).send({ targetLang: 'fr' });
    expect([translated.status, hasSecret(translated.body)]).toEqual([200, []]);
    expect(translated.body.translatedText).toContain('[fr] Call');
    // The customer reads the whole text, and what was saved did not change.
    expect(hasSecret((await call('get', `${matchedOrder.id}/chat/thread`, customer)).body)).toEqual(secrets);

    await prisma.order.update({ where: { id: matchedOrder.id }, data: { status: OrderStatus.contracted } });
    expect(hasSecret((await call('get', `${matchedOrder.id}/chat/messages`, business.provider)).body)).toEqual(secrets);
    expect((await call('post', `${matchedOrder.id}/chat/messages/${messages[matchedOrder.id]}/translate`, business.provider).send({ targetLang: 'fr' })).body.cached).toBe(true);
  });

  it('keeps the order chat from clients of the business and from people who left it', async () => {
    const business = await party(BookingMode.quote_first);
    const [client, leftProvider, staff] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
    for (const id of [client, leftProvider, staff]) await user(id, 'provider');
    await prisma.companyUser.create({ data: { companyId: business.workspace, userId: client, role: 'client' } });
    await prisma.companyUser.create({ data: { companyId: business.workspace, userId: staff, role: 'staff' } });
    const invited = await order(business, OrderStatus.matching);
    await prisma.offerMatchAttempt.create({ data: {
      offerId: invited.id, packageId: business.pkg, providerId: business.provider, workspaceId: business.workspace,
      status: MatchAttemptStatus.invited, score: 1, expiresAt: new Date(Date.now() + 3_600_000),
    } });
    // The chosen person is no longer a member of the business.
    const matched = await order(business, OrderStatus.contracted, {
      matchedProviderId: leftProvider, matchedWorkspaceId: business.workspace, matchedPackageId: business.pkg,
    });
    const send = (method: 'get' | 'post', path: string, userId: string) => request(app)[method](`/api/orders/${path}`)
      .set('Authorization', `Bearer ${signAccessToken({ userId, role: userId === customer ? 'customer' : 'provider', email: `${userId}@example.invalid` })}`);

    for (const id of [invited.id, matched.id]) {
      expect((await send('get', `${id}/chat/thread`, client)).status).toBe(403);
      expect((await send('post', `${id}/chat/messages`, client).send({ text: 'hello' })).status).toBe(403);
      expect((await send('get', `${id}/chat/thread`, staff)).status).toBe(200);
    }
    expect((await send('get', `${matched.id}/chat/messages`, leftProvider)).status).toBe(403);

    const posted = await send('post', `${matched.id}/chat/messages`, staff).send({ text: 'The car is ready.' });
    expect(posted.status).toBe(201);
    // A masked message keeps the text from before masking for the support team only.
    const thread = await prisma.orderChatThread.findUniqueOrThrow({ where: { orderId: matched.id } });
    await prisma.orderChatMessage.create({ data: {
      threadId: thread.id, senderId: staff, senderRole: 'provider', originalText: 'Call me on 604-555-0199', displayText: 'Call me on [hidden]', metadata: { moderationReview: { internalNote: 'Note 604-555-0177' } },
    } });
    for (const path of ['thread', 'messages']) {
      const chosen = await send('get', `${matched.id}/chat/${path}`, business.provider);
      expect(chosen.status).toBe(200);
      expect(JSON.stringify(chosen.body)).not.toMatch(/604-555-01(99|77)/);
    }
    const seen = await send('get', `${matched.id}/chat/messages`, customer);
    expect(seen.status).toBe(200);
    expect(JSON.stringify(seen.body)).not.toMatch(/604-555-01(99|77)/);
  });

  it('does not show a business what was written to the business booked before it', async () => {
    const first = await party(BookingMode.quote_first);
    const second = await party(BookingMode.quote_first);
    const { id } = await order(second, OrderStatus.matched, {
      matchedProviderId: second.provider, matchedWorkspaceId: second.workspace, matchedPackageId: second.pkg,
    });
    const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000);
    await prisma.offerMatchAttempt.create({ data: {
      offerId: id, packageId: first.pkg, providerId: first.provider, workspaceId: first.workspace,
      status: MatchAttemptStatus.superseded, score: 1, invitedAt: ago(60), matchedAt: ago(50), supersededAt: ago(30),
    } });
    const thread = await prisma.orderChatThread.create({ data: { orderId: id, customerId: customer, providerId: first.provider } });
    const say = (text: string, createdAt: Date) => prisma.orderChatMessage.create({ data: {
      threadId: thread.id, senderId: customer, senderRole: 'customer', originalText: text, displayText: text, createdAt,
    } });
    const old = await say('For the first business only.', ago(40));
    await say('For the second business.', ago(10));
    const send = (method: 'get' | 'post', path: string, userId: string) => request(app)[method](`/api/orders/${id}/chat/${path}`)
      .set('Authorization', `Bearer ${signAccessToken({ userId, role: userId === customer ? 'customer' : 'provider', email: `${userId}@example.invalid` })}`);

    for (const path of ['thread', 'messages']) {
      const theirs = JSON.stringify((await send('get', path, second.provider)).body);
      expect(theirs).toContain('For the second business.');
      expect(theirs).not.toContain('For the first business only.');
      expect(JSON.stringify((await send('get', path, customer)).body)).toContain('For the first business only.');
    }
    expect((await send('post', `messages/${old.id}/translate`, second.provider).send({ targetLang: 'fr' })).status).toBe(404);

    // The same messages do not reach the new business through a contract.
    const context = await request(app).get(`/api/orders/${id}/contracts/context`)
      .set('Authorization', `Bearer ${signAccessToken({ userId: second.provider, role: 'provider', email: `${second.provider}@example.invalid` })}`);
    expect(context.status).toBe(200);
    expect(JSON.stringify(context.body)).toContain('For the second business.');
    expect(JSON.stringify(context.body)).not.toContain('For the first business only.');
  });

  // A walk-in order has no match attempt, so only the audit log says that the business changed.
  it.each([
    ['an admin override', () => ({ action: 'ORDER_MATCH_OVERRIDE', metadata: {} })],
    ['a refusal', (first: string) => ({ action: 'ORDER_CUSTOMER_REFUSED_MATCH', metadata: { matchedWorkspaceId: first } })],
  ])('hides the walk-in business chat from the next business after %s', async (_name, release) => {
    const first = await party(BookingMode.quote_first);
    const second = await party(BookingMode.quote_first);
    const { id } = await order(second, OrderStatus.matched, {
      matchedProviderId: second.provider, matchedWorkspaceId: second.workspace, matchedPackageId: second.pkg,
    });
    const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000);
    await prisma.auditLog.create({ data: { resourceType: 'order', resourceId: id, timestamp: ago(30), ...release(first.workspace) } });
    const thread = await prisma.orderChatThread.create({ data: { orderId: id, customerId: customer, providerId: first.provider } });
    for (const [text, minutes] of [['For the walk-in business only.', 40], ['For the next business.', 10]] as const) {
      await prisma.orderChatMessage.create({ data: {
        threadId: thread.id, senderId: customer, senderRole: 'customer', originalText: text, displayText: text, createdAt: ago(minutes),
      } });
    }
    const read = async (userId: string) => JSON.stringify((await request(app).get(`/api/orders/${id}/chat/messages`)
      .set('Authorization', `Bearer ${signAccessToken({ userId, role: userId === customer ? 'customer' : 'provider', email: `${userId}@example.invalid` })}`)).body);
    expect(await read(second.provider)).toContain('For the next business.');
    expect(await read(second.provider)).not.toContain('For the walk-in business only.');
    expect(await read(customer)).toContain('For the walk-in business only.');
  });
});
