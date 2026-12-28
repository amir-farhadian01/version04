import { MatchAttemptStatus, OrderStatus, Prisma } from '@prisma/client';
import prisma from '../db.js';
import { publish } from '../bus.js';
import { fullPackagesOfChosen } from '../chosenBusiness.js';
import { holdRequest, SEARCHING } from '../openOrder.js';
import { phaseFromStatus } from '../orderPhase.js';
import { ProviderNotEligibleError, requireBookablePackage } from '../providerEligibility.js';
import {
  findEligibleNegotiationPackagesForOffer,
  type EligibilityQueryOptions,
  type ScoreWeightMultipliers,
} from './eligibility.js';

export const POOL_SIZE = parseInt(process.env.ROUND_ROBIN_POOL_SIZE ?? '5', 10);
export const WINDOW_MS =
  parseInt(process.env.ROUND_ROBIN_WINDOW_HOURS ?? '24', 10) * 3600 * 1000;

export class RoundRobinValidationError extends Error {
  readonly statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'RoundRobinValidationError';
  }
}

export function parseOrderPriorityWeights(
  json: Prisma.JsonValue | null | undefined,
): ScoreWeightMultipliers | null {
  if (json == null || typeof json !== 'object' || Array.isArray(json)) return null;
  const weights = (json as Record<string, unknown>).weights;
  if (weights == null || typeof weights !== 'object' || Array.isArray(weights)) return null;
  const w = weights as Record<string, unknown>;
  const num = (k: string): number | undefined => {
    const v = w[k];
    return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
  };
  const out: ScoreWeightMultipliers = {};
  const d = num('distance');
  const r = num('rating');
  const p = num('price');
  const rr = num('responseRate');
  if (d !== undefined) out.distance = d;
  if (r !== undefined) out.rating = r;
  if (p !== undefined) out.price = p;
  if (rr !== undefined) out.responseRate = rr;
  return Object.keys(out).length ? out : null;
}

type Candidate = { package: { id: string; providerId: string; workspaceId: string } };

/** The business may have lost its eligibility since the list of candidates was read. */
async function stillBookable(tx: Prisma.TransactionClient, { package: pkg }: Candidate): Promise<boolean> {
  try {
    await requireBookablePackage(tx, { packageId: pkg.id, providerId: pkg.providerId, workspaceId: pkg.workspaceId });
    return true;
  } catch (err) {
    if (err instanceof ProviderNotEligibleError) return false;
    throw err;
  }
}

/** For a caller that holds the request: another search may have invited since the list was read. */
async function attemptedPackageIds(tx: Prisma.TransactionClient, orderId: string): Promise<Set<string>> {
  const rows = await tx.offerMatchAttempt.findMany({ where: { offerId: orderId }, select: { packageId: true } });
  return new Set(rows.map((row) => row.packageId));
}

/** Nobody can be invited. An order that was cancelled or chosen in the meantime stays as it is. */
async function markNobodyToInvite(orderId: string): Promise<void> {
  await prisma.order.updateMany({
    where: { id: orderId, status: { in: [...SEARCHING] }, matchedProviderId: null },
    data: {
      autoMatchExhausted: true,
      status: OrderStatus.submitted,
      phase: phaseFromStatus(OrderStatus.submitted),
      matchingExpiresAt: null,
    },
  });
}

/** One business asked alone gets half of the time there is, so that the others can still answer after it. */
function timeAlone(order: { matchingExpiresAt: Date | null; scheduledAt: Date | null }, now: Date, usual: number): number {
  const left = [order.matchingExpiresAt, order.scheduledAt].map((end) => (end ? end.getTime() - now.getTime() : 0)).filter((ms) => ms > 0);
  return Math.min(usual, ...left) / 2;
}

/**
 * Sprint J: invite top negotiation-eligible providers into a matching pool.
 */
export async function roundRobinInviteOffer(
  orderId: string,
  /** With `onlyPackageId` nobody else is invited, and an order whose package cannot be invited stays as it is. */
  options?: EligibilityQueryOptions & { onlyPackageId?: string },
): Promise<{ invitedCount: number; attemptIds: string[] }> {
  const only = options?.onlyPackageId;
  const now = new Date();
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      serviceCatalog: true,
      customer: { select: { orderPriorities: true } },
    },
  });
  if (!order?.serviceCatalog) {
    throw new RoundRobinValidationError('Order or catalog not found');
  }

  const lock = order.serviceCatalog.lockedBookingMode?.trim();
  if (lock === 'booking' || lock === 'direct_booking') {
    if (only) return { invitedCount: 0, attemptIds: [] };
    throw new RoundRobinValidationError(
      'Round-robin matching requires a negotiation-capable catalog (not locked to booking or direct_booking only)',
    );
  }

  const weightMultipliers = parseOrderPriorityWeights(order.customer?.orderPriorities ?? null);

  const attemptedRows = await prisma.offerMatchAttempt.findMany({
    where: { offerId: orderId },
    select: { packageId: true },
  });
  const attempted = [...new Set([...attemptedRows.map((r) => r.packageId), ...(await fullPackagesOfChosen(order))])];
  const eligible = (await findEligibleNegotiationPackagesForOffer(orderId, attempted, weightMultipliers, options))
    .filter((row) => !only || row.package.id === only);
  const pool = Number.isFinite(POOL_SIZE) && POOL_SIZE > 0 ? POOL_SIZE : 5;

  if (eligible.length === 0) {
    if (only) return { invitedCount: 0, attemptIds: [] };
    await markNobodyToInvite(orderId);
    return { invitedCount: 0, attemptIds: [] };
  }

  const usual = Number.isFinite(WINDOW_MS) && WINDOW_MS > 0 ? WINDOW_MS : 86400000;
  const expiresAt = new Date(now.getTime() + (only ? timeAlone(order, now, usual) : usual));
  const created = await prisma.$transaction(async (tx) => {
    if (!(await holdRequest(tx, orderId))) return 'order_changed' as const;
    const invitedNow = await attemptedPackageIds(tx, orderId);
    const open = eligible.filter((row) => !invitedNow.has(row.package.id));
    if (open.length === 0) return 'order_changed' as const;
    const picked: typeof eligible = [];
    for (const row of open) {
      if (picked.length === pool) break;
      if (await stillBookable(tx, row)) picked.push(row);
    }
    if (picked.length === 0) return [];

    const attempts = await Promise.all(
      picked.map((row) =>
        tx.offerMatchAttempt.create({
          data: {
            offerId: orderId,
            packageId: row.package.id,
            providerId: row.package.providerId,
            workspaceId: row.package.workspaceId,
            status: MatchAttemptStatus.invited,
            score: row.score,
            distanceKm: row.distanceKm,
            invitedAt: now,
            expiresAt,
            metadata: row.breakdown as Prisma.InputJsonValue,
          },
        }),
      ),
    );

    await tx.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.matching,
        phase: phaseFromStatus(OrderStatus.matching),
        autoMatchExhausted: false,
        matchingExpiresAt: expiresAt,
        matchedPackageId: null,
        matchedProviderId: null,
        matchedWorkspaceId: null,
      },
    });

    await tx.auditLog.create({
      data: {
        action: 'ORDER_ROUND_ROBIN_STARTED',
        resourceType: 'order',
        resourceId: orderId,
        metadata: {
          invitedCount: attempts.length,
          attemptIds: attempts.map((a) => a.id),
          expiresAt: expiresAt.toISOString(),
        } as Prisma.InputJsonValue,
      },
    });
    return attempts;
  });
  if (created === 'order_changed') return { invitedCount: 0, attemptIds: [] };
  if (created.length === 0) {
    if (only) return { invitedCount: 0, attemptIds: [] };
    await markNobodyToInvite(orderId);
    return { invitedCount: 0, attemptIds: [] };
  }

  try {
    await publish('orders.round_robin_started', {
      orderId,
      attemptIds: created.map((a) => a.id),
      expiresAt: expiresAt.toISOString(),
    });
  } catch {
    /* NATS optional */
  }

  return {
    invitedCount: created.length,
    attemptIds: created.map((a) => a.id),
  };
}

/**
 * After decline or expiry: add one replacement invite without extending the matching window.
 */
export async function replaceAttempt(
  orderId: string,
  failedPackageId: string,
  keepExpiresAt: Date,
): Promise<{ reMatched: boolean; newAttemptId?: string }> {
  const attemptedRows = await prisma.offerMatchAttempt.findMany({
    where: { offerId: orderId },
    select: { packageId: true },
  });
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { customer: { select: { orderPriorities: true } } },
  });
  const attempted = [...new Set([...attemptedRows.map((r) => r.packageId), ...(order ? await fullPackagesOfChosen(order) : [])])];
  const weightMultipliers = parseOrderPriorityWeights(order?.customer?.orderPriorities ?? null);
  const candidates = await findEligibleNegotiationPackagesForOffer(orderId, attempted, weightMultipliers);
  return prisma.$transaction(async (tx) => {
    if (!(await holdRequest(tx, orderId))) return { reMatched: false };
    const invitedNow = await attemptedPackageIds(tx, orderId);
    for (const candidate of candidates) {
      if (invitedNow.has(candidate.package.id) || !(await stillBookable(tx, candidate))) continue;
      const created = await tx.offerMatchAttempt.create({
        data: {
          offerId: orderId,
          packageId: candidate.package.id,
          providerId: candidate.package.providerId,
          workspaceId: candidate.package.workspaceId,
          status: MatchAttemptStatus.invited,
          score: candidate.score,
          distanceKm: candidate.distanceKm,
          invitedAt: new Date(),
          expiresAt: keepExpiresAt,
          metadata: candidate.breakdown as Prisma.InputJsonValue,
        },
        select: { id: true },
      });
      return { reMatched: true, newAttemptId: created.id };
    }
    await tx.order.update({ where: { id: orderId }, data: { autoMatchExhausted: true } });
    return { reMatched: false };
  });
}

/**
 * Lazy expiry: mark stale invited attempts expired and try one replacement each (same window end).
 * The package that was asked alone, because the customer chose it, is not replaced: `chosenExpired`
 * tells the caller to search among all the others, with a new window.
 */
export async function expireStaleAttempts(
  orderId: string,
  chosenPackageId: () => Promise<string | null> = async () => null,
): Promise<{ expiredCount: number; replaced: number; chosenExpired: boolean }> {
  const now = new Date();
  const stale = await prisma.offerMatchAttempt.findMany({
    where: {
      offerId: orderId,
      status: MatchAttemptStatus.invited,
      expiresAt: { lt: now },
    },
    select: { id: true, packageId: true, expiresAt: true },
  });

  if (stale.length === 0) return { expiredCount: 0, replaced: 0, chosenExpired: false };

  let replaced = 0;
  let chosenExpired = false;
  const chosen = await chosenPackageId();
  for (const row of stale) {
    // The business may have answered in the meantime.
    const expired = await prisma.offerMatchAttempt.updateMany({
      where: { id: row.id, status: MatchAttemptStatus.invited },
      data: { status: MatchAttemptStatus.expired, respondedAt: now },
    });
    if (expired.count === 0) continue;
    if (row.packageId === chosen) {
      chosenExpired = true;
      continue;
    }
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { matchingExpiresAt: true },
    });
    const basis = row.expiresAt ?? order?.matchingExpiresAt ?? new Date(now.getTime());
    const rep = await replaceAttempt(orderId, row.packageId, basis);
    if (rep.reMatched) replaced++;
    try {
      await publish('attempts.expired', {
        attemptId: row.id,
        orderId,
        ...(rep.newAttemptId != null ? { replacedBy: rep.newAttemptId } : {}),
      });
    } catch {
      /* optional */
    }
  }

  return { expiredCount: stale.length, replaced, chosenExpired };
}
