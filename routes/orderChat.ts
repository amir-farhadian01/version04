import { Router, Response } from 'express';
import { ChatMessageType, ChatModerationStatus, MatchAttemptStatus, OrderKind, OrderStatus, Prisma, type OrderChatMessage, type OrderChatThread } from '@prisma/client';
import prisma from '../lib/db.js';
import { publish } from '../lib/bus.js';
import { authenticate, AuthRequest } from '../lib/auth.middleware.js';
import { moderateMessage } from '../lib/chatModeration.js';
import { translateText } from '../lib/chatTranslate.js';
import { customerPickedBusiness, hideInText } from '../lib/customerContact.js';
import { actsForBusinessOf, listMyBusinessWorkspaces } from '../lib/workspaceAccess.js';
import { messagesOpenToBusiness } from '../lib/orderChatView.js';
import { userHasActiveInboxAttemptForOrder } from '../lib/orderNegotiationAccess.js';

const router = Router({ mergeParams: true });

const MESSAGE_LIMIT_MAX = 100;
const MESSAGE_TEXT_MAX = 4000;
const PREVIEW_MAX = 160;
const OPEN_CHAT_STATUSES = new Set<OrderStatus>([
  OrderStatus.matching,
  OrderStatus.matched,
  OrderStatus.contracted,
  OrderStatus.paid,
  OrderStatus.in_progress,
  OrderStatus.completed,
]);

type RoleKind = 'customer' | 'provider' | 'admin' | 'invited_provider' | 'forbidden';

function parseLimit(raw: unknown, fallback: number): number {
  const n = typeof raw === 'string' ? Number.parseInt(raw, 10) : Number.NaN;
  if (Number.isNaN(n)) return fallback;
  return Math.max(1, Math.min(MESSAGE_LIMIT_MAX, n));
}

function parseText(body: unknown): string {
  const text = (body as Record<string, unknown>)?.text;
  return typeof text === 'string' ? text.trim() : '';
}

async function provisionalProviderIdForPreMatch(orderId: string): Promise<string | null> {
  const attempt = await prisma.offerMatchAttempt.findFirst({
    where: {
      offerId: orderId,
      status: {
        in: [
          MatchAttemptStatus.invited,
          MatchAttemptStatus.accepted,
          MatchAttemptStatus.matched,
        ],
      },
    },
    orderBy: { invitedAt: 'desc' },
    select: { providerId: true },
  });
  return attempt?.providerId ?? null;
}

async function resolveChatRole(
  order: {
    customerId: string;
    matchedProviderId: string | null;
    matchedWorkspaceId: string | null;
  },
  req: AuthRequest,
  opts: { preMatchInviteReader: boolean },
): Promise<RoleKind> {
  const uid = req.user?.userId;
  const role = req.user?.role;
  if (!uid || !role) return 'forbidden';
  if (['owner', 'platform_admin', 'support', 'finance'].includes(role)) return 'admin';
  if (uid === order.customerId) return 'customer';
  // Only the business side: a `client` member and somebody who left the business are refused.
  if (await actsForBusinessOf(uid, order)) return 'provider';
  if (opts.preMatchInviteReader) return 'invited_provider';
  return 'forbidden';
}

type ChatOrder = Parameters<typeof customerPickedBusiness>[0] & { customerId: string; address: string | null };

/** A business that the customer has not picked reads the chat by the rule of `lib/customerContact.ts`. */
function hidesContact(roleKind: RoleKind, order: ChatOrder): boolean {
  return roleKind === 'invited_provider' || (roleKind === 'provider' && !customerPickedBusiness(order));
}

function messageFor(roleKind: RoleKind, order: ChatOrder, message: OrderChatMessage) {
  // The text from before masking is for the support team only.
  if (roleKind === 'admin') return message;
  if (!hidesContact(roleKind, order)) return { ...message, originalText: message.displayText, metadata: null };
  const text = hideInText(message.displayText, order.address);
  return {
    ...message,
    senderId: message.senderId === order.customerId ? null : message.senderId,
    displayText: text,
    originalText: text,
    // A translation can write a number or an address in a way that the rule does not find.
    translatedText: null,
    // Notes of the support team can hold contact details too.
    metadata: null,
  };
}

function threadFor(roleKind: RoleKind, order: ChatOrder, thread: OrderChatThread) {
  return hidesContact(roleKind, order) ? { ...thread, customerId: null } : thread;
}

/** The link of the notice that marks a chat as unread; it also opens the chat. */
const chatLink = (orderId: string) => `/orders/${orderId}?tab=chat`;

/** `upTo`: when the messages were read. One that arrived after it stays unread. */
async function markRead(userId: string, orderId: string, threadId: string, upTo: Date) {
  const where = { userId, type: 'message', link: chatLink(orderId) };
  const { count } = await prisma.notification.updateMany({ where: { ...where, read: false }, data: { read: true } });
  if (!count) return;
  const late = await prisma.orderChatMessage.findFirst({
    where: { threadId, senderId: { not: userId }, createdAt: { gt: upTo } },
    orderBy: { createdAt: 'asc' },
    select: { createdAt: true },
  });
  if (!late) return;
  const newest = await prisma.notification.findFirst({ where, orderBy: { createdAt: 'desc' }, select: { id: true } });
  if (newest) await prisma.notification.update({ where: { id: newest.id }, data: { read: false, createdAt: late.createdAt } });
}

/** One unread notice per person and order, dated with the first message that was not read. */
async function noticeNewMessage(
  order: { id: string; customerId: string; matchedProviderId: string | null; matchedWorkspaceId: string | null },
  senderId: string,
  sentAt: Date,
) {
  const team = order.matchedWorkspaceId
    ? await prisma.company.findUnique({
        where: { id: order.matchedWorkspaceId },
        select: { ownerId: true, members: { select: { userId: true } } },
      })
    : null;
  const business: string[] = [];
  for (const userId of new Set([order.matchedProviderId, team?.ownerId, ...(team?.members ?? []).map((m) => m.userId)])) {
    if (userId && (await actsForBusinessOf(userId, order))) business.push(userId);
  }
  const link = chatLink(order.id);
  for (const userId of new Set([order.customerId, ...business])) {
    if (userId === senderId) continue;
    if (await prisma.notification.findFirst({ where: { userId, type: 'message', link, read: false }, select: { id: true } })) continue;
    await prisma.notification.create({
      data: { userId, type: 'message', link, createdAt: sentAt, title: 'New message', message: 'You have a new message about an order.' },
    });
  }
}

export interface InboxItem {
  id: string;
  userName: string | null;
  service: string;
  lastMessage: string;
  time: string;
  unread: number;
}

const INBOX_LIMIT = 100;

/** The order chats of a person: as the customer, or (`workspaceId`) for one business they work in. */
export async function listInbox(userId: string, workspaceId?: string): Promise<InboxItem[]> {
  const threads = await prisma.orderChatThread.findMany({
    where: { messages: { some: {} }, order: workspaceId ? { matchedWorkspaceId: workspaceId } : { customerId: userId } },
    orderBy: { updatedAt: 'desc' },
    take: INBOX_LIMIT,
    select: {
      order: {
        select: {
          id: true, customerId: true, matchedProviderId: true, status: true, matchedWorkspaceId: true,
          orderKind: true, address: true, jobRecord: { select: { id: true } },
          serviceCatalog: { select: { name: true } },
          matchedWorkspace: { select: { name: true } },
          customer: { select: { displayName: true } },
        },
      },
      id: true,
    },
  });
  const notices = await prisma.notification.findMany({
    where: { userId, type: 'message', read: false, link: { in: threads.map(({ order }) => chatLink(order.id)) } },
    select: { link: true, createdAt: true },
  });
  const unreadSince = new Map(notices.map((notice) => [notice.link, notice.createdAt]));
  const roleKind: RoleKind = workspaceId ? 'provider' : 'customer';
  const items: InboxItem[] = [];
  for (const { id: threadId, order } of threads) {
    const seen = workspaceId ? await messagesOpenToBusiness(order.id, [workspaceId]) : {};
    const last = await prisma.orderChatMessage.findFirst({ where: { threadId, ...seen }, orderBy: { createdAt: 'desc' } });
    if (!last) continue;
    const since = unreadSince.get(chatLink(order.id));
    const unread = since
      ? await prisma.orderChatMessage.count({
          where: { AND: [{ threadId, senderId: { not: userId }, createdAt: { gte: since } }, seen] },
        })
      : 0;
    items.push({
      id: order.id,
      userName: workspaceId
        ? (hidesContact(roleKind, order) ? null : order.customer?.displayName ?? null)
        : order.matchedWorkspace?.name ?? null,
      service: order.serviceCatalog?.name ?? '',
      lastMessage: messageFor(roleKind, order, last).displayText.slice(0, PREVIEW_MAX),
      time: last.createdAt.toISOString(),
      unread,
    });
  }
  return items.sort((a, b) => b.time.localeCompare(a.time));
}

async function ensureThread(
  orderId: string,
  req: AuthRequest,
): Promise<
  | {
      thread: Awaited<ReturnType<typeof prisma.orderChatThread.upsert>>;
      order: {
        id: string;
        customerId: string;
        matchedProviderId: string | null;
        status: OrderStatus;
        matchedWorkspaceId: string | null;
        serviceCatalogId: string;
        orderKind: OrderKind;
        address: string | null;
        jobRecord: { id: string } | null;
      };
      roleKind: RoleKind;
      seen: Prisma.OrderChatMessageWhereInput;
    }
  | { error: { status: number; body: Record<string, unknown> } }
> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      customerId: true,
      matchedProviderId: true,
      status: true,
      matchedWorkspaceId: true,
      serviceCatalogId: true,
      orderKind: true,
      address: true,
      jobRecord: { select: { id: true } },
    },
  });
  if (!order) return { error: { status: 404, body: { error: 'Order not found' } } as const };

  const uid = req.user!.userId;
  const preMatchReader = !order.matchedProviderId && (await userHasActiveInboxAttemptForOrder(uid, orderId, { businessSideOnly: true }));
  const threadProviderId = order.matchedProviderId ?? (await provisionalProviderIdForPreMatch(orderId));

  if (!threadProviderId) {
    return {
      error: {
        status: 400,
        body: {
          error: 'Chat opens once a provider is invited or matched on this order.',
          code: 'NO_MATCHED_PROVIDER',
        },
      },
    };
  }

  const roleKind = await resolveChatRole(order, req, { preMatchInviteReader: preMatchReader });
  if (roleKind === 'forbidden') {
    return { error: { status: 403, body: { error: 'Forbidden' } } };
  }

  const thread = await prisma.orderChatThread.upsert({
    where: { orderId },
    create: {
      orderId,
      customerId: order.customerId,
      providerId: threadProviderId,
    },
    update: {
      customerId: order.customerId,
      ...(order.matchedProviderId ? { providerId: order.matchedProviderId } : {}),
    },
  });
  let seen: Prisma.OrderChatMessageWhereInput = {};
  if (roleKind === 'provider' || roleKind === 'invited_provider') {
    const mine = order.matchedWorkspaceId && roleKind === 'provider'
      ? [order.matchedWorkspaceId]
      : (await listMyBusinessWorkspaces(uid)).map(({ id }) => id);
    seen = await messagesOpenToBusiness(orderId, mine);
  }
  return { thread, order, roleKind, seen };
}

router.use(authenticate);

router.get('/thread', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    if (!orderId) return res.status(400).json({ error: 'orderId is required' });
    const result = await ensureThread(orderId, req);
    if ('error' in result) return res.status(result.error.status).json(result.error.body);

    const readAt = new Date();
    const messages = await prisma.orderChatMessage.findMany({
      where: { threadId: result.thread.id, ...result.seen },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    await markRead(req.user!.userId, orderId, result.thread.id, readAt);
    return res.json({
      thread: threadFor(result.roleKind, result.order, result.thread),
      messages: messages.reverse().map((message) => messageFor(result.roleKind, result.order, message)),
      role: result.roleKind,
      readOnly: result.roleKind === 'invited_provider',
    });
  } catch (err: unknown) {
    console.error(err);
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Internal error' });
  }
});

router.get('/messages', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    if (!orderId) return res.status(400).json({ error: 'orderId is required' });
    const result = await ensureThread(orderId, req);
    if ('error' in result) return res.status(result.error.status).json(result.error.body);

    const limit = parseLimit(req.query.limit, 50);
    const cursorId = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
    const cursorRow = cursorId
      ? await prisma.orderChatMessage.findUnique({ where: { id: cursorId }, select: { createdAt: true, threadId: true } })
      : null;
    if (cursorId && (!cursorRow || cursorRow.threadId !== result.thread.id)) {
      return res.status(400).json({ error: 'Invalid cursor' });
    }

    const readAt = new Date();
    const rows = await prisma.orderChatMessage.findMany({
      where: {
        threadId: result.thread.id,
        ...result.seen,
        ...(cursorRow ? { createdAt: { lt: cursorRow.createdAt } } : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
    });
    if (!cursorRow) await markRead(req.user!.userId, orderId, result.thread.id, readAt);
    const nextCursor = rows.length === limit ? rows[rows.length - 1]?.id ?? null : null;
    return res.json({ items: rows.reverse().map((message) => messageFor(result.roleKind, result.order, message)), nextCursor });
  } catch (err: unknown) {
    console.error(err);
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Internal error' });
  }
});

router.post('/messages', async (req: AuthRequest, res: Response) => {
  try {
    // Taken before the access check: a message for one business must not be dated after its release.
    const sentAt = new Date();
    const orderId = req.params.orderId;
    if (!orderId) return res.status(400).json({ error: 'orderId is required' });
    const result = await ensureThread(orderId, req);
    if ('error' in result) return res.status(result.error.status).json(result.error.body);

    if (result.roleKind === 'invited_provider') {
      return res.status(403).json({
        error: 'You can read this thread now; sending messages unlocks when your workspace is the matched provider.',
        code: 'CHAT_READ_ONLY_UNTIL_MATCHED',
      });
    }

    if (!OPEN_CHAT_STATUSES.has(result.order.status)) {
      return res.status(400).json({ error: 'Chat is not available for this order state' });
    }
    const text = parseText(req.body);
    if (!text) return res.status(400).json({ error: 'text is required' });
    if (text.length > MESSAGE_TEXT_MAX) return res.status(400).json({ error: `A message can have ${MESSAGE_TEXT_MAX} characters at most` });
    if (result.thread.isClosed) {
      return res.status(400).json({ error: 'This chat thread is closed' });
    }

    const sourceLang =
      typeof (req.body as Record<string, unknown>)?.sourceLang === 'string'
        ? String((req.body as Record<string, unknown>).sourceLang).trim().toLowerCase()
        : undefined;
    const translateTo =
      typeof (req.body as Record<string, unknown>)?.translateTo === 'string'
        ? String((req.body as Record<string, unknown>).translateTo).trim().toLowerCase()
        : undefined;

    const moderation = moderateMessage(text);
    const maskedAttempts24h = await prisma.orderChatMessage.count({
      where: {
        threadId: result.thread.id,
        moderationStatus: ChatModerationStatus.masked,
        senderId: req.user!.userId,
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });
    if ((moderation.action === 'mask' && maskedAttempts24h >= 3) || moderation.action === 'block') {
      return res.status(400).json({
        error: 'Message blocked for safety. Please keep communication in-app without contact details.',
        reasons: [...moderation.reasons, 'repeated_contact_sharing'],
      });
    }

    const senderRole =
      result.roleKind === 'admin' ? 'admin' : result.roleKind === 'customer' ? 'customer' : 'provider';
    const messageType =
      result.roleKind === 'admin'
        ? ChatMessageType.system
        : ChatMessageType.text;
    const moderationStatus =
      moderation.action === 'allow'
        ? ChatModerationStatus.clean
        : moderation.action === 'mask'
          ? ChatModerationStatus.masked
          : moderation.action === 'flag'
            ? ChatModerationStatus.flagged
            : ChatModerationStatus.blocked;

    let translatedText: string | null = null;
    let detectedSourceLang: string | null = sourceLang ?? null;
    if (translateTo) {
      const tr = await translateText({ text: moderation.displayText, sourceLang, targetLang: translateTo });
      translatedText = tr.translatedText;
      detectedSourceLang = tr.detectedSourceLang;
    }

    const created = await prisma.orderChatMessage.create({
      data: {
        threadId: result.thread.id,
        createdAt: sentAt,
        senderId: req.user!.userId,
        senderRole,
        type: messageType,
        originalText: text,
        displayText: moderation.displayText,
        moderationStatus,
        moderationReasons: moderation.reasons.length ? (moderation.reasons as unknown as Prisma.InputJsonValue) : undefined,
        sourceLang: detectedSourceLang ?? undefined,
        targetLang: translateTo ?? undefined,
        translatedText: translatedText ?? undefined,
      },
    });
    await prisma.orderChatThread.update({
      where: { id: result.thread.id },
      data: { updatedAt: new Date() },
    });
    // A failed notice must not make a saved message look unsent.
    await noticeNewMessage(result.order, created.senderId, sentAt).catch((err: unknown) => console.error('chat notice failed', err));
    await publish('chat.message.created', {
      orderId,
      threadId: result.thread.id,
      messageId: created.id,
      senderId: created.senderId,
      senderRole: created.senderRole,
      moderationStatus: created.moderationStatus,
    });
    return res.status(201).json(messageFor(result.roleKind, result.order, created));
  } catch (err: unknown) {
    console.error(err);
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Internal error' });
  }
});

router.post('/messages/:id/translate', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    const messageId = req.params.id;
    if (!orderId || !messageId) return res.status(400).json({ error: 'orderId and message id are required' });
    const result = await ensureThread(orderId, req);
    if ('error' in result) return res.status(result.error.status).json(result.error.body);

    if (result.roleKind === 'invited_provider') {
      return res.status(403).json({
        error: 'Translation is available after your workspace is the matched provider.',
        code: 'CHAT_READ_ONLY_UNTIL_MATCHED',
      });
    }

    const targetLang =
      typeof (req.body as Record<string, unknown>)?.targetLang === 'string'
        ? String((req.body as Record<string, unknown>).targetLang).trim().toLowerCase()
        : '';
    if (!targetLang) return res.status(400).json({ error: 'targetLang is required' });

    const msg = await prisma.orderChatMessage.findFirst({
      where: { id: messageId, threadId: result.thread.id, ...result.seen },
    });
    if (!msg) return res.status(404).json({ error: 'Message not found' });

    if (hidesContact(result.roleKind, result.order)) {
      // Not saved: the customer and a business that was picked get the whole text.
      const { displayText, sourceLang } = messageFor(result.roleKind, result.order, msg);
      const shown = await translateText({ text: displayText, sourceLang: sourceLang ?? undefined, targetLang });
      return res.json({
        messageId: msg.id,
        translatedText: shown.translatedText,
        detectedSourceLang: shown.detectedSourceLang ?? sourceLang ?? null,
        cached: false,
      });
    }

    if (msg.targetLang === targetLang && msg.translatedText) {
      return res.json({
        messageId: msg.id,
        translatedText: msg.translatedText,
        detectedSourceLang: msg.sourceLang ?? null,
        cached: true,
      });
    }

    const tr = await translateText({
      text: msg.displayText,
      sourceLang: msg.sourceLang ?? undefined,
      targetLang,
    });
    const updated = await prisma.orderChatMessage.update({
      where: { id: msg.id },
      data: {
        sourceLang: tr.detectedSourceLang ?? msg.sourceLang ?? undefined,
        targetLang,
        translatedText: tr.translatedText,
      },
      select: { id: true, translatedText: true, sourceLang: true },
    });
    return res.json({
      messageId: updated.id,
      translatedText: updated.translatedText ?? msg.displayText,
      detectedSourceLang: updated.sourceLang ?? null,
      cached: false,
    });
  } catch (err: unknown) {
    console.error(err);
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Internal error' });
  }
});

export default router;

