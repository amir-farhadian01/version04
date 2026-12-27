import { MatchAttemptStatus, OrderStatus, type Prisma } from '@prisma/client';
import prisma from './db.js';
import {
  findEligibleNegotiationPackagesForOffer,
  findEligiblePackagesForOffer,
} from './matching/eligibility.js';
import { autoMatchOffer } from './matching/orchestrator.js';
import { roundRobinInviteOffer } from './matching/roundRobin.js';
import { phaseFromStatus } from './orderPhase.js';

export class MatchChangedError extends Error {}

/**
 * The customer does not want the business that was found. The order is open again,
 * and the business is remembered on its match so that later searches leave it out.
 */
export async function refuseMatch(
  tx: Prisma.TransactionClient,
  order: { id: string; customerId: string },
  match: { matchedPackageId: string; matchedProviderId: string | null; matchedWorkspaceId: string | null },
  now: Date,
): Promise<void> {
  const claimed = await tx.order.updateMany({
    where: { id: order.id, customerId: order.customerId, status: OrderStatus.matched, ...match },
    data: {
      status: OrderStatus.matching,
      phase: phaseFromStatus(OrderStatus.matching),
      matchedPackageId: null,
      matchedProviderId: null,
      matchedWorkspaceId: null,
    },
  });
  if (claimed.count !== 1) throw new MatchChangedError();
  const attempts = await tx.offerMatchAttempt.findMany({
    where: { offerId: order.id, status: MatchAttemptStatus.matched },
    select: { id: true, metadata: true },
  });
  for (const attempt of attempts) {
    await tx.offerMatchAttempt.update({
      where: { id: attempt.id },
      data: {
        // Not `declined`: that counts as an answer of the business.
        status: MatchAttemptStatus.superseded,
        supersededAt: now,
        metadata: { ...(attempt.metadata as Prisma.JsonObject | null), refusedByCustomer: true },
      },
    });
  }
  await tx.auditLog.create({
    data: {
      actorId: order.customerId,
      action: 'ORDER_CUSTOMER_REFUSED_MATCH',
      resourceType: 'order',
      resourceId: order.id,
      metadata: match as Prisma.InputJsonValue,
    },
  });
}

/** Every package of the businesses the customer refused for this order. */
export async function refusedPackageIds(orderId: string): Promise<string[]> {
  const refused = await prisma.offerMatchAttempt.findMany({
    where: { offerId: orderId, metadata: { path: ['refusedByCustomer'], equals: true } },
    select: { workspaceId: true },
  });
  if (refused.length === 0) return [];
  const packages = await prisma.providerServicePackage.findMany({
    where: { workspaceId: { in: refused.map((attempt) => attempt.workspaceId) } },
    select: { id: true },
  });
  return packages.map((pkg) => pkg.id);
}

/** The order may have been cancelled or matched while the search was running. */
const stillOpen = (orderId: string): Prisma.OrderWhereInput => ({
  id: orderId,
  status: { in: [OrderStatus.matching, OrderStatus.submitted] },
  matchedProviderId: null,
});

/**
 * Looks for another business, as after sending the request: first one that can be booked
 * directly, then invitations. When nobody is found the request stays saved.
 */
export async function searchAgain(orderId: string): Promise<void> {
  const refused = await refusedPackageIds(orderId);
  let outcome = 'no_eligible_providers';

  if ((await findEligiblePackagesForOffer(orderId, refused)).length > 0) {
    const result = await autoMatchOffer(orderId, { excludePackageIds: refused });
    if (result.matched) return;
    if (result.reason === 'capacity_exceeded') outcome = 'capacity_exceeded';
  }

  const attempted = await prisma.offerMatchAttempt.findMany({
    where: { offerId: orderId },
    select: { packageId: true },
  });
  const invitable = await findEligibleNegotiationPackagesForOffer(
    orderId,
    attempted.map((attempt) => attempt.packageId),
  );
  // The invitations choose their own packages, so none may belong to a refused business.
  if (
    invitable.length > 0 &&
    !invitable.some((candidate) => refused.includes(candidate.package.id)) &&
    (await prisma.order.count({ where: stillOpen(orderId) })) === 1
  ) {
    const { invitedCount } = await roundRobinInviteOffer(orderId);
    if (invitedCount > 0) return;
  }

  await recordNobodyFound(orderId, outcome);
}

/** Without this a request with nobody to wait for would keep saying that it waits. */
export async function recordNobodyFound(orderId: string, lastSubmitMatchOutcome: string): Promise<void> {
  await prisma.order.updateMany({
    where: {
      ...stillOpen(orderId),
      matchAttempts: { none: { status: { in: [MatchAttemptStatus.invited, MatchAttemptStatus.accepted] } } },
    },
    data: {
      status: OrderStatus.submitted,
      phase: phaseFromStatus(OrderStatus.submitted),
      autoMatchExhausted: true,
      matchingExpiresAt: null,
      lastSubmitMatchOutcome,
    },
  });
}
