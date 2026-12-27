import { MatchAttemptStatus, OrderStatus, Prisma } from '@prisma/client';
import prisma from '../db.js';
import { publish } from '../bus.js';
import { holdOrder, OrderNotOpenError, SEARCHING } from '../openOrder.js';
import { phaseFromStatus } from '../orderPhase.js';
import { ProviderNotEligibleError, requireBookablePackage } from '../providerEligibility.js';
import {
  findEligiblePackagesForOffer,
  scoreProviderPackageForOrder,
  type EligibilityQueryOptions,
} from './eligibility.js';

async function markOrderAutoMatchExhausted(orderId: string, depth: number): Promise<void> {
  const { count } = await prisma.order.updateMany({
    where: { id: orderId, status: { in: [...SEARCHING] }, matchedProviderId: null },
    data: {
      status: OrderStatus.submitted,
      phase: phaseFromStatus(OrderStatus.submitted),
      autoMatchExhausted: true,
    },
  });
  if (count === 0) return;
  try {
    await publish('orders.auto_match_exhausted', { orderId, depth });
  } catch {
    /* publish is best-effort */
  }
}

export async function autoMatchOffer(
  orderId: string,
  options?: EligibilityQueryOptions & { excludePackageIds?: string[]; depth?: number },
): Promise<{ matched: boolean; attemptId?: string; reason?: string }> {
  try {
    const depth = options?.depth ?? 0;
    if (depth > 3) {
      await markOrderAutoMatchExhausted(orderId, depth);
      return { matched: false, reason: 'max_depth' };
    }

    const blocking = await prisma.offerMatchAttempt.findFirst({
      where: {
        offerId: orderId,
        status: { in: [MatchAttemptStatus.accepted, MatchAttemptStatus.matched] },
      },
    });
    if (blocking) {
      return { matched: false, reason: 'already_has_active_match' };
    }

    const eligible = await findEligiblePackagesForOffer(orderId, options?.excludePackageIds ?? [], options);
    if (eligible.length === 0) {
      await markOrderAutoMatchExhausted(orderId, depth);
      return { matched: false, reason: 'no_eligible' };
    }

    const now = new Date();
    let capacityRejections = 0;
    for (const best of eligible) {
      const pkg = best.package;
      const metadata = {
        ...best.breakdown,
        rematchDepth: depth,
      } as Prisma.InputJsonValue;

      const attempt = await prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({
          where: { id: orderId },
          select: { status: true, scheduledAt: true, matchedProviderId: true },
        });
        if (!order || order.matchedProviderId ||
            (order.status !== OrderStatus.submitted && order.status !== OrderStatus.matching)) {
          return { kind: 'order_changed' } as const;
        }

        // The business may have lost its eligibility since the list was read.
        const bookable = () => requireBookablePackage(tx, { packageId: pkg.id, providerId: pkg.providerId, workspaceId: pkg.workspaceId })
          .catch((err: unknown) => {
            if (err instanceof ProviderNotEligibleError) return null;
            throw err;
          });

        if (order.scheduledAt) {
          // Preserve the calendar-day and minute semantics of the slot precheck.
          // The matched order itself is the durable claim; Redis is not authoritative.
          const dayStart = new Date(order.scheduledAt);
          dayStart.setHours(0, 0, 0, 0);
          const dayEnd = new Date(dayStart);
          dayEnd.setDate(dayEnd.getDate() + 1);
          const slotStart = new Date(Math.floor(order.scheduledAt.getTime() / 60_000) * 60_000);
          const slotEnd = new Date(slotStart.getTime() + 60_000);
          // All workers share the lock even if their local timezone differs.
          // Local daily-window policy remains unchanged from the precheck.
          const lockKey = JSON.stringify(['direct-booking', pkg.providerId]);
          await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;

          const currentPackage = await bookable();
          if (!currentPackage) return { kind: 'package_unavailable' } as const;

          const confirmed = {
            matchedProviderId: pkg.providerId,
            id: { not: orderId },
            status: { in: [
              OrderStatus.matched, OrderStatus.contracted, OrderStatus.paid,
              OrderStatus.in_progress, OrderStatus.completed, OrderStatus.disputed, OrderStatus.closed,
            ] },
          };
          const dailyCount = await tx.order.count({
            where: { ...confirmed, scheduledAt: { gte: dayStart, lt: dayEnd } },
          });
          if (dailyCount >= currentPackage.maxDailyBookings || await tx.order.findFirst({
            where: { ...confirmed, scheduledAt: { gte: slotStart, lt: slotEnd } },
            select: { id: true },
          })) {
            return { kind: 'capacity_conflict' } as const;
          }
        } else if (!(await bookable())) {
          return { kind: 'package_unavailable' } as const;
        }

        const claimed = await tx.order.updateMany({
          where: {
            id: orderId,
            status: order.status,
            matchedProviderId: null,
            scheduledAt: order.scheduledAt,
          },
          data: {
            status: OrderStatus.matched,
            phase: phaseFromStatus(OrderStatus.matched),
            matchedPackageId: pkg.id,
            matchedProviderId: pkg.providerId,
            matchedWorkspaceId: pkg.workspaceId,
            autoMatchExhausted: false,
          },
        });
        if (claimed.count !== 1) return { kind: 'order_changed' } as const;

        await tx.offerMatchAttempt.updateMany({
          where: {
            offerId: orderId,
            status: { in: [MatchAttemptStatus.matched, MatchAttemptStatus.invited] },
          },
          data: { status: MatchAttemptStatus.superseded, supersededAt: now },
        });

        const att = await tx.offerMatchAttempt.create({
          data: {
            offerId: orderId,
            packageId: pkg.id,
            providerId: pkg.providerId,
            workspaceId: pkg.workspaceId,
            status: MatchAttemptStatus.matched,
            score: best.score,
            distanceKm: best.distanceKm,
            invitedAt: now,
            matchedAt: now,
            metadata,
          },
        });

        await tx.auditLog.create({
          data: {
            action: 'ORDER_AUTO_MATCHED',
            resourceType: 'order',
            resourceId: orderId,
            metadata: {
              attemptId: att.id,
              packageId: pkg.id,
              providerId: pkg.providerId,
              workspaceId: pkg.workspaceId,
              score: best.score,
              breakdown: best.breakdown,
              distanceKm: best.distanceKm,
            } as Prisma.InputJsonValue,
          },
        });

        return { kind: 'matched', id: att.id } as const;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

      if (attempt.kind === 'capacity_conflict') {
        capacityRejections++;
        continue;
      }
      if (attempt.kind === 'package_unavailable') continue;
      if (attempt.kind === 'order_changed') {
        if (options?.propagateErrors) throw new Error('Order changed before direct booking was confirmed');
        return { matched: false, reason: 'order_changed' };
      }

      const matchedPayload = {
        orderId,
        attemptId: attempt.id,
        packageId: pkg.id,
        providerId: pkg.providerId,
        workspaceId: pkg.workspaceId,
        score: best.score,
      };
      try {
        await publish('orders.auto_matched', matchedPayload);
        await publish('orders.matched', matchedPayload);
      } catch {
        /* optional NATS */
      }
      return { matched: true, attemptId: attempt.id };
    }

    if (capacityRejections > 0) {
      return { matched: false, reason: 'capacity_exceeded' };
    }
    // As if the search had found nobody: the caller goes on to the businesses that send an offer.
    await markOrderAutoMatchExhausted(orderId, depth);
    return { matched: false, reason: 'package_unavailable' };
  } catch (err) {
    if (options?.propagateErrors) throw err;
    console.error('autoMatchOffer', err);
    return { matched: false, reason: err instanceof Error ? err.message : 'error' };
  }
}

/** Later the customer has paid or the work has started: a new match would lose the refund or the work. */
export const MANUAL_MATCH_STATUSES: readonly OrderStatus[] = [
  OrderStatus.submitted, OrderStatus.matching, OrderStatus.matched, OrderStatus.contracted,
];

export async function manualMatchOffer(
  orderId: string,
  packageId: string,
  actorId: string,
): Promise<{ attemptId: string }> {
  try {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new Error('Order not found');
    }

    const pkg = await prisma.providerServicePackage.findFirst({
      where: {
        id: packageId,
        serviceCatalogId: order.serviceCatalogId,
        isActive: true,
        archivedAt: null,
      },
      include: { workspace: true, provider: true, serviceCatalog: true },
    });
    if (!pkg) {
      throw new Error('Package not found or inactive for this order catalog');
    }

    const strict = await findEligiblePackagesForOffer(orderId, []);
    const pick = strict.find((e) => e.package.id === packageId) ?? null;
    const scored =
      pick ?? (await scoreProviderPackageForOrder(order, pkg));

    const now = new Date();
    const metadata = {
      ...scored.breakdown,
      rematchDepth: 0,
      manualOverride: true,
    } as Prisma.InputJsonValue;

    const attempt = await prisma.$transaction(async (tx) => {
      if (!(await holdOrder(tx, orderId, MANUAL_MATCH_STATUSES))) throw new OrderNotOpenError();
      await tx.offerMatchAttempt.updateMany({
        where: {
          offerId: orderId,
          status: { in: [MatchAttemptStatus.matched, MatchAttemptStatus.invited] },
        },
        data: { status: MatchAttemptStatus.superseded, supersededAt: now },
      });

      const att = await tx.offerMatchAttempt.create({
        data: {
          offerId: orderId,
          packageId: pkg.id,
          providerId: pkg.providerId,
          workspaceId: pkg.workspaceId,
          status: MatchAttemptStatus.matched,
          score: scored.score,
          distanceKm: scored.distanceKm,
          invitedAt: now,
          matchedAt: now,
          metadata,
        },
      });

      await tx.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.matched,
          phase: phaseFromStatus(OrderStatus.matched),
          matchedPackageId: pkg.id,
          matchedProviderId: pkg.providerId,
          matchedWorkspaceId: pkg.workspaceId,
          autoMatchExhausted: false,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          action: 'ORDER_MATCH_OVERRIDE',
          resourceType: 'order',
          resourceId: orderId,
          metadata: {
            attemptId: att.id,
            packageId: pkg.id,
            score: scored.score,
            breakdown: scored.breakdown,
          } as Prisma.InputJsonValue,
        },
      });

      return att;
    });

    const matchedPayload = {
      orderId,
      attemptId: attempt.id,
      packageId: pkg.id,
      providerId: pkg.providerId,
      workspaceId: pkg.workspaceId,
      score: scored.score,
    };
    try {
      await publish('orders.auto_matched', matchedPayload);
      await publish('orders.matched', matchedPayload);
    } catch {
      /* optional NATS */
    }

    return { attemptId: attempt.id };
  } catch (err) {
    console.error('manualMatchOffer', err);
    throw err;
  }
}
