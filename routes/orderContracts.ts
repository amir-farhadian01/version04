import { Router, Response } from 'express';
import {
  ContractActionType,
  ContractVersionStatus,
  OrderStatus,
  Prisma,
} from '@prisma/client';
import prisma from '../lib/db.js';
import { publish } from '../lib/bus.js';
import { authenticate, AuthRequest } from '../lib/auth.middleware.js';
import { phaseFromStatus } from '../lib/orderPhase.js';
import { customerForBusiness, customerPickedBusiness, hideContactInOrder, hideInText } from '../lib/customerContact.js';
import { actsForBusinessOf, assertWorkspaceCrmAccess, WorkspaceAccessError } from '../lib/workspaceAccess.js';
import { userHasActiveInboxAttemptForOrder } from '../lib/orderNegotiationAccess.js';
import { generateContractDraft } from '../lib/contractDraft.js';
import { analyzeMismatch } from '../lib/contractMismatchGuard.js';
import { createContractEvent } from '../lib/contractEvents.js';
import {
  assertProviderHasRoom,
  CAPACITY_EXCEEDED_RESPONSE,
  lockProviderCalendar,
  ProviderCapacityExceededError,
} from '../lib/bookingCapacity.js';
import { lastMatchEndedAt, scheduleJob } from '../lib/orderJob.js';
import { messagesOpenToBusiness } from '../lib/orderChatView.js';
import { notifyBusinessBookingConfirmed, notifyContract, type ContractEventName } from '../lib/orderLifecycleNotifications.js';
import {
  assertBookingPartyEligible,
  PROVIDER_NOT_ELIGIBLE_RESPONSE,
  ProviderNotEligibleError,
} from '../lib/providerEligibility.js';
import {
  getContractTemplateDefinition,
  listContractTemplateDefinitions,
} from '../lib/contractTemplateCatalog.js';
import { buildContractTemplateContext, renderContractTemplate } from '../lib/renderContractTemplate.js';
import { CONTRACT_PRICE_RESPONSE, ContractPriceError, agreeOnPrice, agreedPackage, assertContractPrice, bundlePrice } from '../lib/agreedPrice.js';

const router = Router({ mergeParams: true });

router.use(authenticate);

const ADMIN_ROLES = new Set(['owner', 'platform_admin', 'support', 'finance']);

function displayName(u: {
  displayName: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string;
}): string {
  if (u.displayName?.trim()) return u.displayName.trim();
  const n = [u.firstName, u.lastName].filter(Boolean).join(' ').trim();
  if (n) return n;
  return u.email;
}

/** The package has the price the customer agreed to, so a contract of a confirmed booking has it too. */
async function loadOrderForContracts(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      customer: {
        select: { id: true, email: true, displayName: true, firstName: true, lastName: true },
      },
      matchedProvider: {
        select: { id: true, email: true, displayName: true, firstName: true, lastName: true },
      },
      matchedPackage: {
        select: {
          id: true,
          name: true,
          description: true,
          finalPrice: true,
          currency: true,
        },
      },
      matchedWorkspace: { select: { id: true, name: true } },
      lineItems: { select: { title: true, totalPriceCents: true, packageSnapshot: true } },
      orderContract: {
        include: {
          currentVersion: true,
          versions: { orderBy: { versionNumber: 'desc' } },
          events: { orderBy: { createdAt: 'desc' }, take: 200 },
        },
      },
    },
  });
  return order && { ...order, matchedPackage: agreedPackage(order) };
}

/** Before one of these ends, an approval is what confirms the booking. */
const UNCONFIRMED_STATUSES: OrderStatus[] = [OrderStatus.submitted, OrderStatus.matching, OrderStatus.matched];

class OrderChangedError extends Error {}

/** The contract is saved already: a notice that fails does not undo it. */
async function tellAboutContract(orderId: string, event: ContractEventName): Promise<void> {
  await notifyContract(orderId, event).catch((err: unknown) => {
    console.error('Failed to notify about a contract:', err);
  });
}

/** A version sent by an earlier business stays in the contract after a new match. */
async function sentByMatchedBusiness(
  sentById: string | null,
  order: { matchedProviderId: string | null; matchedWorkspaceId: string | null },
): Promise<boolean> {
  if (!sentById) return false;
  if (sentById === order.matchedProviderId) return true;
  if (!order.matchedWorkspaceId) return false;
  try {
    await assertWorkspaceCrmAccess(sentById, order.matchedWorkspaceId);
    return true;
  } catch (e) {
    if (e instanceof WorkspaceAccessError) return false;
    throw e;
  }
}

async function resolveParticipantRole(
  order: {
    id: string;
    customerId: string;
    matchedProviderId: string | null;
    matchedWorkspaceId: string | null;
  },
  req: AuthRequest,
): Promise<'customer' | 'provider' | 'admin' | 'invited_provider' | 'forbidden'> {
  const uid = req.user?.userId;
  const role = req.user?.role;
  if (!uid || !role) return 'forbidden';
  if (ADMIN_ROLES.has(role)) return 'admin';
  if (uid === order.customerId) return 'customer';
  // The business side only: a member with the `client` role is a customer of the workspace.
  if (await actsForBusinessOf(uid, order)) return 'provider';
  if (!order.matchedProviderId && (await userHasActiveInboxAttemptForOrder(uid, order.id, { businessSideOnly: true }))) {
    return 'invited_provider';
  }
  return 'forbidden';
}

type OrderForContracts = NonNullable<Awaited<ReturnType<typeof loadOrderForContracts>>>;

/** The order as a business may read it and write it into a contract. */
function orderForBusiness(order: OrderForContracts): OrderForContracts {
  if (customerPickedBusiness(order)) return order;
  const customer = { ...customerForBusiness(order.customer, false), id: order.customer.id, email: '' };
  return { ...hideContactInOrder(order), customerId: order.customerId, customer };
}

const businessOf = (order: OrderForContracts) => (order.matchedWorkspaceId ? [order.matchedWorkspaceId] : []);

/** The chat as a business may read it and write it into a contract. */
function chatTextForBusiness(order: OrderForContracts, text: string): string {
  return customerPickedBusiness(order) ? text : hideInText(text, order.address);
}

/** For the text of a contract, which stays the same after the choice. */
function orderForContractText(order: OrderForContracts): OrderForContracts {
  const shown = orderForBusiness(order);
  if (customerPickedBusiness(order)) return shown;
  const place = 'The exact address is the one in the order. The business receives it when the booking is confirmed.';
  return { ...shown, address: shown.address ? `${shown.address}. ${place}` : place };
}

/**
 * The contracts of an order as its business may read them: only what was written in its own match,
 * and before the choice without the id of the customer and without contact details in the notes.
 */
async function contractsForBusiness(order: OrderForContracts): Promise<OrderForContracts['orderContract']> {
  const shell = order.orderContract;
  if (!shell) return null;
  const endedAt = await lastMatchEndedAt(prisma, order.id);
  const own = ({ createdAt }: { createdAt: Date }) => !endedAt || createdAt > endedAt;
  const picked = customerPickedBusiness(order);
  const id = (value: string) => (picked || value !== order.customerId ? value : '');
  const note = (value: string | null) => (picked || value === null ? value : hideInText(value, order.address));
  const version = (row: (typeof shell.versions)[number]) => ({
    ...row,
    reviewedById: row.reviewedById === null ? null : id(row.reviewedById) || null,
    reviewNote: note(row.reviewNote),
  });
  return {
    ...shell,
    currentVersion: shell.currentVersion && own(shell.currentVersion) ? version(shell.currentVersion) : null,
    versions: shell.versions.filter(own).map(version),
    events: shell.events.filter(own).map((event) => ({ ...event, actorId: id(event.actorId), note: note(event.note) })),
  };
}

/** The customer sees a contract once it was sent; a draft is only for the business. */
function contractsForCustomer(order: OrderForContracts): OrderForContracts['orderContract'] {
  const shell = order.orderContract;
  if (!shell) return null;
  // Older contracts made from a quote have no time of sending.
  const versions = shell.versions.filter(
    ({ sentAt, status }) => sentAt !== null || (status !== ContractVersionStatus.draft && status !== ContractVersionStatus.superseded),
  );
  const seen = new Set(versions.map(({ id }) => id));
  const events = shell.events.filter(({ versionId }) => versionId === null || seen.has(versionId));
  const current = shell.currentVersion && seen.has(shell.currentVersion.id) ? shell.currentVersion : null;
  return { ...shell, currentVersionId: current?.id ?? null, currentVersion: current, versions, events };
}

/** What this reader may see of the contracts. */
async function contractsFor(role: 'customer' | 'provider' | 'admin', order: OrderForContracts) {
  if (role === 'provider') return contractsForBusiness(order);
  return role === 'customer' ? contractsForCustomer(order) : order.orderContract;
}

const CONTRACT_CHANGED = { code: 'ORDER_CHANGED', error: 'The contract changed in the meantime. Reload it and try again.' };

const MAX_TITLE = 200;
const MAX_TEXT = 20_000;

/** A contract is sent until the work is finished; a change during the work is a new version. */
const BEFORE_FINISH: OrderStatus[] = [
  OrderStatus.submitted, OrderStatus.matching, OrderStatus.matched, OrderStatus.contracted, OrderStatus.paid, OrderStatus.in_progress,
];

function contractsGate(order: { matchedProviderId: string | null; status: OrderStatus }): {
  ok: boolean;
  status: number;
  message: string;
  code?: string;
} {
  if (!order.matchedProviderId) {
    return {
      ok: false,
      status: 400,
      message: 'Order has no matched provider yet',
      code: 'NO_MATCHED_PROVIDER',
    };
  }
  if (order.status === OrderStatus.draft || order.status === OrderStatus.cancelled) {
    return { ok: false, status: 400, message: 'Contracts are not available for this order state', code: 'ORDER_STATE' };
  }
  return { ok: true, status: 200, message: '' };
}

function pickStr(v: unknown): string | undefined {
  if (typeof v === 'string') {
    const t = v.trim();
    return t.length ? t : undefined;
  }
  return undefined;
}

function parseDate(v: unknown): Date | undefined {
  const s = pickStr(v);
  if (!s) return undefined;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function newestSentVersionNumber(
  versions: Array<{ versionNumber: number; status: ContractVersionStatus }>,
): number | null {
  const sent = versions.filter((v) => v.status === ContractVersionStatus.sent);
  if (!sent.length) return null;
  return Math.max(...sent.map((v) => v.versionNumber));
}

router.get('/context', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    if (!orderId) return res.status(400).json({ error: 'orderId is required' });
    const loaded = await loadOrderForContracts(orderId);
    if (!loaded) return res.status(404).json({ error: 'Order not found' });
    const role = await resolveParticipantRole(loaded, req);
    const order = role === 'customer' || role === 'admin' ? loaded : orderForBusiness(loaded);
    if (role === 'forbidden') return res.status(403).json({ error: 'Forbidden' });
    if (role === 'invited_provider') {
      const orderSummary = [
        order.description,
        JSON.stringify(order.answers ?? {}),
        order.address,
        `Schedule flexibility: ${order.scheduleFlexibility}`,
        order.scheduledAt ? `Scheduled at: ${order.scheduledAt.toISOString()}` : '',
      ]
        .filter(Boolean)
        .join('\n');
      return res.json({
        readOnly: true,
        code: 'CONTRACTS_LOCKED_UNTIL_MATCHED',
        lockReason:
          'Contract drafting unlocks when your workspace is the matched provider. You can review this summary until then.',
        order: {
          id: order.id,
          status: order.status,
          phase: order.phase,
          description: order.description,
          answers: order.answers,
          address: order.address,
          scheduledAt: order.scheduledAt,
          scheduleFlexibility: order.scheduleFlexibility,
        },
        package: null,
        chatMessages: [],
        orderSummary,
      });
    }
    const gate = contractsGate(order);
    if (!gate.ok) {
      return res.status(gate.status).json({ error: gate.message, ...(gate.code ? { code: gate.code } : {}) });
    }

    const thread = await prisma.orderChatThread.findUnique({
      where: { orderId },
      include: {
        messages: {
          where: role === 'provider' ? await messagesOpenToBusiness(orderId, businessOf(loaded)) : {},
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: { id: true, displayText: true, senderRole: true, createdAt: true },
        },
      },
    });
    const messages = (thread?.messages ?? []).reverse().map((message) => (
      role === 'provider' ? { ...message, displayText: chatTextForBusiness(loaded, message.displayText) } : message
    ));

    const orderSummary = [
      order.description,
      JSON.stringify(order.answers ?? {}),
      order.address,
      `Schedule flexibility: ${order.scheduleFlexibility}`,
      order.scheduledAt ? `Scheduled at: ${order.scheduledAt.toISOString()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    return res.json({
      order: {
        id: order.id,
        status: order.status,
        phase: order.phase,
        description: order.description,
        answers: order.answers,
        address: order.address,
        scheduledAt: order.scheduledAt,
        scheduleFlexibility: order.scheduleFlexibility,
      },
      package: order.matchedPackage,
      chatMessages: messages,
      orderSummary,
    });
  } catch (err: unknown) {
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    if (!orderId) return res.status(400).json({ error: 'orderId is required' });
    const order = await loadOrderForContracts(orderId);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const role = await resolveParticipantRole(order, req);
    if (role === 'forbidden') return res.status(403).json({ error: 'Forbidden' });
    if (role === 'invited_provider') {
      return res.json({
        readOnly: true,
        code: 'CONTRACTS_LOCKED_UNTIL_MATCHED',
        lockReason:
          'No contract versions yet for your workspace in pre-match state. Editing and send unlock when you are the matched provider.',
        contract: null,
        versions: [],
        events: [],
      });
    }
    const gate = contractsGate(order);
    if (!gate.ok) {
      return res.status(gate.status).json({ error: gate.message, ...(gate.code ? { code: gate.code } : {}) });
    }

    const shell = await contractsFor(role, order);
    if (!shell) {
      return res.json({ contract: null, versions: [], events: [] });
    }
    return res.json({
      contract: {
        id: shell.id,
        orderId: shell.orderId,
        currentVersionId: shell.currentVersionId,
        createdAt: shell.createdAt,
        updatedAt: shell.updatedAt,
        currentVersion: shell.currentVersion,
      },
      versions: shell.versions,
      events: shell.events,
    });
  } catch (err: unknown) {
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/draft-from-ai', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    if (!orderId) return res.status(400).json({ error: 'orderId is required' });
    const loaded = await loadOrderForContracts(orderId);
    if (!loaded) return res.status(404).json({ error: 'Order not found' });
    const role = await resolveParticipantRole(loaded, req);
    const order = orderForContractText(loaded);
    if (role === 'invited_provider') {
      return res.status(403).json({
        error: 'AI draft is available after your workspace is the matched provider.',
        code: 'CONTRACTS_READ_ONLY_UNTIL_MATCHED',
      });
    }
    if (role !== 'provider') return res.status(403).json({ error: 'Only the matched provider can create an AI draft' });
    const gate = contractsGate(order);
    if (!gate.ok) {
      return res.status(gate.status).json({ error: gate.message, ...(gate.code ? { code: gate.code } : {}) });
    }

    const thread = await prisma.orderChatThread.findUnique({
      where: { orderId },
      include: {
        messages: { where: await messagesOpenToBusiness(orderId, businessOf(loaded)), orderBy: { createdAt: 'desc' }, take: 50, select: { displayText: true } },
      },
    });
    const chatSummary = (thread?.messages ?? [])
      .map((m) => chatTextForBusiness(loaded, m.displayText))
      .reverse()
      .join('\n---\n');

    const orderSummary = [
      order.description,
      typeof order.answers === 'object' ? JSON.stringify(order.answers) : '',
      order.address,
    ]
      .filter(Boolean)
      .join('\n');

    const pkg = order.matchedPackage;
    const price = pkg ?? bundlePrice(order.lineItems);
    const scheduleLine =
      order.scheduledAt != null
        ? `${order.scheduledAt.toISOString()} (${order.scheduleFlexibility})`
        : order.scheduleFlexibility;

    const draft = await generateContractDraft({
      orderSummary,
      packageLabel: pkg?.name ?? 'Matched package',
      packagePrice: price?.finalPrice ?? null,
      packageCurrency: price?.currency ?? 'CAD',
      chatSummary,
      customerName: displayName(order.customer),
      providerName: order.matchedProvider ? displayName(order.matchedProvider) : 'Provider',
      scheduleLine,
    });

    const result = await prisma.$transaction(async (tx) => {
      let shell = await tx.orderContract.findUnique({ where: { orderId } });
      if (!shell) {
        shell = await tx.orderContract.create({ data: { orderId } });
      }
      const agg = await tx.contractVersion.aggregate({
        where: { contractId: shell.id },
        _max: { versionNumber: true },
      });
      const nextNum = (agg._max.versionNumber ?? 0) + 1;
      const mismatchWarningsJson = draft.mismatchWarnings.length
        ? (draft.mismatchWarnings as Prisma.InputJsonValue)
        : Prisma.JsonNull;

      const version = await tx.contractVersion.create({
        data: {
          contractId: shell.id,
          versionNumber: nextNum,
          status: ContractVersionStatus.draft,
          title: draft.title,
          termsMarkdown: draft.termsMarkdown,
          policiesMarkdown: draft.policiesMarkdown || null,
          scopeSummary: draft.scopeSummary || null,
          amount: price?.finalPrice ?? draft.amount,
          currency: price?.currency ?? draft.currency,
          generatedByAi: true,
          generationPrompt: 'draft-from-ai',
          generationContext: {
            orderSummary: orderSummary.slice(0, 12000),
            chatExcerpt: chatSummary.slice(0, 12000),
          } as Prisma.InputJsonValue,
          mismatchWarnings: mismatchWarningsJson,
        },
      });
      return { shell, version };
    });

    return res.status(201).json(result);
  } catch (err: unknown) {
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/draft', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    if (!orderId) return res.status(400).json({ error: 'orderId is required' });
    const order = await loadOrderForContracts(orderId);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const role = await resolveParticipantRole(order, req);
    if (role === 'invited_provider') {
      return res.status(403).json({
        error: 'Saving drafts is available after your workspace is the matched provider.',
        code: 'CONTRACTS_READ_ONLY_UNTIL_MATCHED',
      });
    }
    if (role !== 'provider') return res.status(403).json({ error: 'Only the matched provider can edit drafts' });
    const gate = contractsGate(order);
    if (!gate.ok) {
      return res.status(gate.status).json({ error: gate.message, ...(gate.code ? { code: gate.code } : {}) });
    }

    const body = req.body as Record<string, unknown>;
    const title = pickStr(body.title);
    const termsMarkdown = pickStr(body.termsMarkdown);
    if (!title || !termsMarkdown) {
      return res.status(400).json({ error: 'title and termsMarkdown are required' });
    }
    const policiesMarkdown = pickStr(body.policiesMarkdown);
    const scopeSummary = pickStr(body.scopeSummary);
    if (title.length > MAX_TITLE || [termsMarkdown, policiesMarkdown, scopeSummary].some((text) => (text?.length ?? 0) > MAX_TEXT)) {
      return res.status(400).json({ error: `The title has at most ${MAX_TITLE} characters and each text at most ${MAX_TEXT}` });
    }
    const startDate = parseDate(body.startDate);
    const endDate = parseDate(body.endDate);
    // The price is the one of the package; only an order without a package names its own.
    const pkg = order.matchedPackage;
    if (!pkg && ((typeof body.amount === 'number' && body.amount < 0) || (pickStr(body.currency)?.length ?? 3) !== 3)) {
      return res.status(400).json({ error: 'amount cannot be negative and currency has three letters' });
    }
    const named = typeof body.amount === 'number' && Number.isFinite(body.amount) ? { finalPrice: body.amount, currency: pickStr(body.currency) } : null;
    const price = pkg ?? named ?? bundlePrice(order.lineItems);
    const amount = price?.finalPrice;
    const currency = price?.currency ?? pickStr(body.currency) ?? 'CAD';

    const thread = await prisma.orderChatThread.findUnique({
      where: { orderId },
      include: {
        messages: { where: await messagesOpenToBusiness(orderId, businessOf(order)), orderBy: { createdAt: 'desc' }, take: 50, select: { displayText: true } },
      },
    });
    const chatSummary = (thread?.messages ?? [])
      .map((m) => chatTextForBusiness(order, m.displayText))
      .reverse()
      .join('\n---\n');
    const mismatchWarnings = analyzeMismatch({
      chatSummary,
      termsMarkdown,
      scopeSummary: scopeSummary ?? null,
      amount: amount ?? null,
    });
    const mismatchWarningsJson = mismatchWarnings.length
      ? (mismatchWarnings as Prisma.InputJsonValue)
      : Prisma.JsonNull;

    const result = await prisma.$transaction(async (tx) => {
      let shell = await tx.orderContract.findUnique({ where: { orderId } });
      if (!shell) {
        shell = await tx.orderContract.create({ data: { orderId } });
      }
      const latest = await tx.contractVersion.findFirst({
        where: { contractId: shell.id },
        orderBy: { versionNumber: 'desc' },
      });
      // A draft of the business before this one stays as it was.
      const endedAt = await lastMatchEndedAt(tx, orderId);
      if (latest?.status === ContractVersionStatus.draft && (!endedAt || latest.createdAt > endedAt)) {
        // A colleague can send it at the same moment; what was sent never changes.
        const updated = await tx.contractVersion.updateMany({
          where: { id: latest.id, status: ContractVersionStatus.draft },
          data: {
            title,
            termsMarkdown,
            policiesMarkdown: policiesMarkdown ?? null,
            scopeSummary: scopeSummary ?? null,
            startDate: startDate ?? null,
            endDate: endDate ?? null,
            amount: amount ?? null,
            currency,
            generatedByAi: false,
            generationPrompt: null,
            generationContext: Prisma.JsonNull,
            mismatchWarnings: mismatchWarningsJson,
          },
        });
        if (updated.count !== 1) throw new OrderChangedError();
        return { shell, version: await tx.contractVersion.findUniqueOrThrow({ where: { id: latest.id } }), created: false };
      }
      const agg = await tx.contractVersion.aggregate({
        where: { contractId: shell.id },
        _max: { versionNumber: true },
      });
      const nextNum = (agg._max.versionNumber ?? 0) + 1;
      const created = await tx.contractVersion.create({
        data: {
          contractId: shell.id,
          versionNumber: nextNum,
          status: ContractVersionStatus.draft,
          title,
          termsMarkdown,
          policiesMarkdown: policiesMarkdown ?? null,
          scopeSummary: scopeSummary ?? null,
          startDate: startDate ?? null,
          endDate: endDate ?? null,
          amount: amount ?? null,
          currency,
          generatedByAi: false,
          mismatchWarnings: mismatchWarningsJson,
        },
      });
      return { shell, version: created, created: true };
    });

    return res.status(result.created ? 201 : 200).json(result);
  } catch (err: unknown) {
    if (err instanceof OrderChangedError) {
      return res.status(409).json({ code: 'ORDER_CHANGED', error: 'This contract was sent in the meantime. Reload it and write a new version.' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/templates', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    if (!orderId) return res.status(400).json({ error: 'orderId is required' });
    const order = await loadOrderForContracts(orderId);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const role = await resolveParticipantRole(order, req);
    if (role === 'forbidden') return res.status(403).json({ error: 'Forbidden' });

    const templates = listContractTemplateDefinitions().map((d) => ({
      id: d.id,
      version: d.version,
      title: d.title,
      description: d.description,
      placeholders: d.placeholders,
    }));
    return res.json({ templates });
  } catch (err: unknown) {
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/draft-from-template', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    if (!orderId) return res.status(400).json({ error: 'orderId is required' });
    const loaded = await loadOrderForContracts(orderId);
    if (!loaded) return res.status(404).json({ error: 'Order not found' });
    const role = await resolveParticipantRole(loaded, req);
    const order = orderForContractText(loaded);
    if (role === 'invited_provider') {
      return res.status(403).json({
        error: 'Template drafts are available after your workspace is the matched provider.',
        code: 'CONTRACTS_READ_ONLY_UNTIL_MATCHED',
      });
    }
    if (role !== 'provider') return res.status(403).json({ error: 'Only the matched provider can create a template draft' });
    const gate = contractsGate(order);
    if (!gate.ok) {
      return res.status(gate.status).json({ error: gate.message, ...(gate.code ? { code: gate.code } : {}) });
    }

    const templateId = pickStr((req.body as Record<string, unknown>)?.templateId);
    if (!templateId) {
      return res.status(400).json({ error: 'templateId is required' });
    }
    const def = getContractTemplateDefinition(templateId);
    if (!def) {
      return res.status(400).json({ error: 'Unknown templateId', code: 'UNKNOWN_TEMPLATE' });
    }

    const thread = await prisma.orderChatThread.findUnique({
      where: { orderId },
      include: {
        messages: { where: await messagesOpenToBusiness(orderId, businessOf(loaded)), orderBy: { createdAt: 'desc' }, take: 50, select: { displayText: true } },
      },
    });
    const chatSummary = (thread?.messages ?? [])
      .map((m) => chatTextForBusiness(loaded, m.displayText))
      .reverse()
      .join('\n---\n');

    // A custom bundle has several packages: the text names them all and their total.
    const total = bundlePrice(order.lineItems);
    const pkg = order.matchedPackage ?? (total && { ...total, name: order.lineItems.map(({ title }) => title).join(', ') });
    const ctx = buildContractTemplateContext({ ...order, matchedPackage: pkg }, chatSummary);
    const rendered = renderContractTemplate(def, ctx);
    const amount =
      pkg?.finalPrice != null && Number.isFinite(pkg.finalPrice) ? pkg.finalPrice : null;
    const currency = pkg?.currency ?? 'CAD';

    const mismatchWarnings = analyzeMismatch({
      chatSummary,
      termsMarkdown: rendered.termsMarkdown,
      scopeSummary: rendered.scopeSummary,
      amount,
    });
    const mismatchWarningsJson = mismatchWarnings.length
      ? (mismatchWarnings as Prisma.InputJsonValue)
      : Prisma.JsonNull;

    const result = await prisma.$transaction(async (tx) => {
      let shell = await tx.orderContract.findUnique({ where: { orderId } });
      if (!shell) {
        shell = await tx.orderContract.create({ data: { orderId } });
      }
      const agg = await tx.contractVersion.aggregate({
        where: { contractId: shell.id },
        _max: { versionNumber: true },
      });
      const nextNum = (agg._max.versionNumber ?? 0) + 1;

      const version = await tx.contractVersion.create({
        data: {
          contractId: shell.id,
          versionNumber: nextNum,
          status: ContractVersionStatus.draft,
          title: rendered.title,
          termsMarkdown: rendered.termsMarkdown,
          policiesMarkdown: rendered.policiesMarkdown || null,
          scopeSummary: rendered.scopeSummary || null,
          amount,
          currency,
          generatedByAi: false,
          generationPrompt: `template:${def.id}`,
          generationContext: {
            templateId: def.id,
            templateVersion: def.version,
            placeholderKeys: Object.keys(ctx),
          } as Prisma.InputJsonValue,
          mismatchWarnings: mismatchWarningsJson,
        },
      });
      return { shell, version };
    });

    return res.status(201).json(result);
  } catch (err: unknown) {
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:versionId/send', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    const versionId = req.params.versionId;
    if (!orderId || !versionId) return res.status(400).json({ error: 'orderId and versionId are required' });
    const order = await loadOrderForContracts(orderId);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const role = await resolveParticipantRole(order, req);
    if (role === 'invited_provider') {
      return res.status(403).json({
        error: 'Sending a contract is available after your workspace is the matched provider.',
        code: 'CONTRACTS_READ_ONLY_UNTIL_MATCHED',
      });
    }
    if (role !== 'provider') return res.status(403).json({ error: 'Only the matched provider can send a draft' });
    const gate = contractsGate(order);
    if (!gate.ok) {
      return res.status(gate.status).json({ error: gate.message, ...(gate.code ? { code: gate.code } : {}) });
    }
    const shell = await contractsForBusiness(order);
    if (!shell) return res.status(404).json({ error: 'No contract for this order' });
    if (!shell.versions.some(({ id }) => id === versionId)) return res.status(404).json({ error: 'Version not found' });

    const uid = req.user!.userId;
    const urole = req.user!.role;

    const updated = await prisma.$transaction(async (tx) => {
      const version = await tx.contractVersion.findFirst({
        where: { id: versionId, contractId: shell.id },
      });
      if (!version) throw Object.assign(new Error('not_found'), { code: 404 });
      if (version.status !== ContractVersionStatus.draft) {
        throw Object.assign(new Error('invalid_state'), { code: 400, msg: 'Only draft versions can be sent' });
      }
      assertContractPrice(order, version);
      // Writing the order waits for a start or a cancellation at the same moment, and makes it wait for this.
      const open = await tx.order.updateMany({
        where: {
          id: orderId,
          status: { in: BEFORE_FINISH },
          matchedProviderId: order.matchedProviderId,
          matchedWorkspaceId: order.matchedWorkspaceId,
        },
        data: { updatedAt: new Date() },
      });
      if (open.count !== 1) throw new OrderChangedError();
      await tx.contractVersion.updateMany({
        where: {
          contractId: shell.id,
          status: ContractVersionStatus.sent,
          id: { not: version.id },
        },
        data: { status: ContractVersionStatus.superseded },
      });
      const sent = await tx.contractVersion.updateMany({
        where: { id: version.id, status: ContractVersionStatus.draft },
        data: {
          status: ContractVersionStatus.sent,
          sentById: uid,
          sentAt: new Date(),
        },
      });
      if (sent.count !== 1) throw new OrderChangedError();
      const v = await tx.contractVersion.findUniqueOrThrow({ where: { id: version.id } });
      await createContractEvent(tx, {
        contractId: shell.id,
        versionId: v.id,
        actorId: uid,
        actorRole: urole,
        actionType: ContractActionType.provider_sent,
      });
      return v;
    });

    await publish('contracts.sent', {
      orderId,
      contractId: shell.id,
      versionId: updated.id,
    });
    await tellAboutContract(orderId, 'sent');
    return res.json({ version: updated });
  } catch (err: unknown) {
    const e = err as { code?: number; message?: string; msg?: string };
    if (err instanceof ContractPriceError) return res.status(409).json(CONTRACT_PRICE_RESPONSE);
    if (err instanceof OrderChangedError) {
      return res.status(409).json({
        code: 'ORDER_CHANGED',
        error: 'The order changed in the meantime, so this contract can no longer be sent. Reload the order.',
      });
    }
    if (e?.code === 404) return res.status(404).json({ error: 'Version not found' });
    if (e?.code === 400) return res.status(400).json({ error: e.msg ?? e.message });
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:versionId/approve', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    const versionId = req.params.versionId;
    if (!orderId || !versionId) return res.status(400).json({ error: 'orderId and versionId are required' });
    const order = await loadOrderForContracts(orderId);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const role = await resolveParticipantRole(order, req);
    if (role !== 'customer') return res.status(403).json({ error: 'Only the customer can approve' });
    const gate = contractsGate(order);
    if (!gate.ok) {
      return res.status(gate.status).json({ error: gate.message, ...(gate.code ? { code: gate.code } : {}) });
    }
    const shell = order.orderContract;
    if (!shell) return res.status(404).json({ error: 'No contract for this order' });

    const uid = req.user!.userId;
    const urole = req.user!.role;

    const allVersions = await prisma.contractVersion.findMany({
      where: { contractId: shell.id },
    });
    const newestSent = newestSentVersionNumber(allVersions);
    const version = allVersions.find((v) => v.id === versionId);
    if (!version) return res.status(404).json({ error: 'Version not found' });

    if (
      version.status === ContractVersionStatus.approved &&
      shell.currentVersionId === versionId &&
      order.status === OrderStatus.contracted
    ) {
      return res.json({ version, order: { id: order.id, status: order.status, phase: order.phase }, idempotent: true });
    }

    if (version.status !== ContractVersionStatus.sent) {
      return res.status(400).json({ error: 'Only a sent version can be approved' });
    }
    if (newestSent == null || version.versionNumber !== newestSent) {
      return res.status(400).json({ error: 'Only the newest sent version can be approved' });
    }

    if (!(await sentByMatchedBusiness(version.sentById, order))) {
      return res.status(409).json({
        code: 'CONTRACT_OF_ANOTHER_BUSINESS',
        error: 'This contract was not sent by the business of this order. Ask the business for a new one.',
      });
    }

    // Before the booking is confirmed the package can still change; the customer agrees to what the contract says.
    if (order.agreedPrice != null || version.amount == null) assertContractPrice(order, version);

    const phase = phaseFromStatus(OrderStatus.contracted, order.phase);
    const match = {
      matchedPackageId: order.matchedPackageId,
      matchedProviderId: order.matchedProviderId,
      matchedWorkspaceId: order.matchedWorkspaceId,
    };

    const { version: vOut, order: oOut, confirmedNow } = await prisma.$transaction(async (tx) => {
      const confirms = UNCONFIRMED_STATUSES.includes(order.status);
      if (confirms && order.matchedProviderId) await lockProviderCalendar(tx, order, order.matchedProviderId);
      // An approval confirms a booking; it never moves paid or started work back.
      const confirmed = await tx.order.updateMany({
        where: { id: orderId, status: { in: UNCONFIRMED_STATUSES }, ...match },
        data: { status: OrderStatus.contracted, phase },
      });
      const o = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
      if (confirmed.count === 1) {
        const pkg = await assertBookingPartyEligible(tx, {
          packageId: match.matchedPackageId,
          providerId: match.matchedProviderId,
          workspaceId: match.matchedWorkspaceId,
        });
        await assertProviderHasRoom(tx, order, match.matchedProviderId!, pkg);
        if (pkg) {
          const agreed = { finalPrice: version.amount ?? pkg.finalPrice, currency: version.currency ?? pkg.currency };
          await tx.order.update({ where: { id: orderId }, data: agreeOnPrice(agreed) });
        }
        await scheduleJob(tx, o);
      } else if (
        UNCONFIRMED_STATUSES.includes(order.status) ||
        o.status === OrderStatus.cancelled ||
        o.matchedProviderId !== match.matchedProviderId ||
        o.matchedWorkspaceId !== match.matchedWorkspaceId
      ) {
        throw new OrderChangedError();
      }
      await tx.contractVersion.updateMany({
        where: {
          contractId: shell.id,
          status: { in: [ContractVersionStatus.sent, ContractVersionStatus.approved] },
          id: { not: version.id },
        },
        data: { status: ContractVersionStatus.superseded },
      });
      // A cancellation or a new version in the meantime closes this one.
      const approved = await tx.contractVersion.updateMany({
        where: { id: version.id, status: ContractVersionStatus.sent },
        data: {
          status: ContractVersionStatus.approved,
          reviewedById: uid,
          reviewedAt: new Date(),
        },
      });
      if (approved.count !== 1) throw new OrderChangedError();
      const v = await tx.contractVersion.findUniqueOrThrow({ where: { id: version.id } });
      await tx.orderContract.update({
        where: { id: shell.id },
        data: { currentVersionId: v.id },
      });
      await createContractEvent(tx, {
        contractId: shell.id,
        versionId: v.id,
        actorId: uid,
        actorRole: urole,
        actionType: ContractActionType.customer_approved,
      });
      return { version: v, order: o, confirmedNow: confirmed.count === 1 };
    });

    await publish('contracts.approved', {
      orderId,
      contractId: shell.id,
      versionId: vOut.id,
    });
    if (confirmedNow) {
      await notifyBusinessBookingConfirmed(orderId).catch((err: unknown) => {
        console.error('Failed to notify the business of a confirmed booking:', err);
      });
    } else {
      await tellAboutContract(orderId, 'approved');
    }
    return res.json({ version: vOut, order: oOut });
  } catch (err: unknown) {
    if (err instanceof ContractPriceError) return res.status(409).json(CONTRACT_PRICE_RESPONSE);
    if (err instanceof ProviderNotEligibleError) return res.status(409).json(PROVIDER_NOT_ELIGIBLE_RESPONSE);
    if (err instanceof ProviderCapacityExceededError) return res.status(409).json(CAPACITY_EXCEEDED_RESPONSE);
    if (err instanceof OrderChangedError) {
      return res.status(409).json({ code: 'ORDER_CHANGED', error: 'The order changed in the meantime. Reload it and try again.' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:versionId/reject', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    const versionId = req.params.versionId;
    if (!orderId || !versionId) return res.status(400).json({ error: 'orderId and versionId are required' });
    const order = await loadOrderForContracts(orderId);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const role = await resolveParticipantRole(order, req);
    if (role !== 'customer') return res.status(403).json({ error: 'Only the customer can reject' });
    const gate = contractsGate(order);
    if (!gate.ok) {
      return res.status(gate.status).json({ error: gate.message, ...(gate.code ? { code: gate.code } : {}) });
    }
    const shell = order.orderContract;
    if (!shell) return res.status(404).json({ error: 'No contract for this order' });

    const body = req.body as { note?: unknown; requestEdit?: unknown };
    const note = typeof body.note === 'string' ? body.note : '';
    if (note.length > 2000) return res.status(400).json({ error: 'note must be at most 2000 characters' });
    const requestEdit = Boolean(body.requestEdit);

    const uid = req.user!.userId;
    const urole = req.user!.role;

    const allVersions = await prisma.contractVersion.findMany({ where: { contractId: shell.id } });
    const newestSent = newestSentVersionNumber(allVersions);
    const version = allVersions.find((v) => v.id === versionId);
    if (!version) return res.status(404).json({ error: 'Version not found' });

    if (version.status === ContractVersionStatus.rejected) {
      return res.json({ version, idempotent: true });
    }
    if (version.status !== ContractVersionStatus.sent) {
      return res.status(400).json({ error: 'Only a sent version can be rejected' });
    }
    if (newestSent == null || version.versionNumber !== newestSent) {
      return res.status(400).json({ error: 'Only the newest sent version can be rejected' });
    }

    const action = requestEdit
      ? ContractActionType.customer_requested_edit
      : ContractActionType.customer_rejected;

    const vOut = await prisma.$transaction(async (tx) => {
      // An approval, a cancellation or a new version in the meantime counts.
      const rejected = await tx.contractVersion.updateMany({
        where: { id: version.id, status: ContractVersionStatus.sent },
        data: {
          status: ContractVersionStatus.rejected,
          reviewedById: uid,
          reviewedAt: new Date(),
          reviewNote: note || null,
        },
      });
      if (rejected.count !== 1) throw new OrderChangedError();
      const v = await tx.contractVersion.findUniqueOrThrow({ where: { id: version.id } });
      await createContractEvent(tx, {
        contractId: shell.id,
        versionId: v.id,
        actorId: uid,
        actorRole: urole,
        actionType: action,
        note: note || null,
        metadata: { requestEdit } as Prisma.InputJsonValue,
      });
      return v;
    });

    await publish('contracts.rejected', {
      orderId,
      contractId: shell.id,
      versionId: vOut.id,
      requestEdit,
    });
    await tellAboutContract(orderId, 'rejected');
    return res.json({ version: vOut });
  } catch (err: unknown) {
    if (err instanceof OrderChangedError) return res.status(409).json(CONTRACT_CHANGED);
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:versionId', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    const versionId = req.params.versionId;
    if (!orderId || !versionId) return res.status(400).json({ error: 'orderId and versionId are required' });
    const order = await loadOrderForContracts(orderId);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const role = await resolveParticipantRole(order, req);
    if (role === 'forbidden') return res.status(403).json({ error: 'Forbidden' });
    if (role === 'invited_provider') {
      return res.status(403).json({
        error: 'Contract version bodies unlock when your workspace is the matched provider.',
        code: 'CONTRACTS_READ_ONLY_UNTIL_MATCHED',
      });
    }
    const gate = contractsGate(order);
    if (!gate.ok) {
      return res.status(gate.status).json({ error: gate.message, ...(gate.code ? { code: gate.code } : {}) });
    }
    const shell = await contractsFor(role, order);
    if (!shell) return res.status(404).json({ error: 'No contract for this order' });
    const version = shell.versions.find(({ id }) => id === versionId);
    if (!version) return res.status(404).json({ error: 'Version not found' });
    return res.json(version);
  } catch (err: unknown) {
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:versionId/supersede', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    const versionId = req.params.versionId;
    if (!orderId || !versionId) return res.status(400).json({ error: 'orderId and versionId are required' });
    const order = await loadOrderForContracts(orderId);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const role = await resolveParticipantRole(order, req);
    if (role === 'invited_provider') {
      return res.status(403).json({
        error: 'Supersede is available after your workspace is the matched provider.',
        code: 'CONTRACTS_READ_ONLY_UNTIL_MATCHED',
      });
    }
    if (role !== 'provider' && role !== 'admin') {
      return res.status(403).json({ error: 'Only provider or admin can supersede' });
    }
    const gate = contractsGate(order);
    if (!gate.ok) {
      return res.status(gate.status).json({ error: gate.message, ...(gate.code ? { code: gate.code } : {}) });
    }
    const shell = await contractsFor(role, order);
    if (!shell) return res.status(404).json({ error: 'No contract for this order' });
    if (!shell.versions.some(({ id }) => id === versionId)) return res.status(404).json({ error: 'Version not found' });

    const uid = req.user!.userId;
    const urole = req.user!.role;
    const actionType =
      role === 'admin' ? ContractActionType.admin_override : ContractActionType.provider_superseded;

    const vOut = await prisma.$transaction(async (tx) => {
      const version = await tx.contractVersion.findFirst({
        where: { id: versionId, contractId: shell.id },
      });
      if (!version) throw Object.assign(new Error('nf'), { code: 404 });
      if (
        version.status !== ContractVersionStatus.draft &&
        version.status !== ContractVersionStatus.sent
      ) {
        throw Object.assign(new Error('bad'), { code: 400, msg: 'Only draft or sent versions can be superseded' });
      }
      const superseded = await tx.contractVersion.updateMany({
        where: { id: version.id, status: version.status },
        data: { status: ContractVersionStatus.superseded },
      });
      if (superseded.count !== 1) throw new OrderChangedError();
      const v = await tx.contractVersion.findUniqueOrThrow({ where: { id: version.id } });
      await createContractEvent(tx, {
        contractId: shell.id,
        versionId: v.id,
        actorId: uid,
        actorRole: urole,
        actionType,
      });
      return v;
    });

    return res.json({ version: vOut });
  } catch (err: unknown) {
    if (err instanceof OrderChangedError) return res.status(409).json(CONTRACT_CHANGED);
    const e = err as { code?: number; msg?: string };
    if (e?.code === 404) return res.status(404).json({ error: 'Version not found' });
    if (e?.code === 400) return res.status(400).json({ error: e.msg });
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
