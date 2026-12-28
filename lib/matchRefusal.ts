import { MatchAttemptStatus, OrderStatus, type Prisma } from '@prisma/client';
import prisma from './db.js';
import { fullPackagesOfChosen } from './chosenBusiness.js';
import {
  findEligibleNegotiationPackagesForOffer,
  findEligiblePackagesForOffer,
} from './matching/eligibility.js';
import { autoMatchOffer } from './matching/orchestrator.js';
import { roundRobinInviteOffer } from './matching/roundRobin.js';
import { closeContracts, orderSearchLockKey } from './orderCancellation.js';
import { MATCH_REFUSED_ACTION } from './orderJob.js';
import { phaseFromStatus } from './orderPhase.js';

export class MatchChangedError extends Error {}

/**
 * The customer does not want the business that was found. The order is open again,
 * and the audit log remembers the business so that later searches leave it out.
 */
export async function refuseMatch(
  tx: Prisma.TransactionClient,
  order: { id: string; customerId: string; serviceCatalogId: string },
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
  await tx.offerMatchAttempt.updateMany({
    where: { offerId: order.id, status: MatchAttemptStatus.matched },
    // Not `declined`: that counts as an answer of the business.
    data: { status: MatchAttemptStatus.superseded, supersededAt: now },
  });
  await closeContracts(tx, order.id);
  await closeOtherPackages(tx, order, match.matchedWorkspaceId, now);
  await tx.auditLog.create({
    data: {
      actorId: order.customerId,
      action: MATCH_REFUSED_ACTION,
      resourceType: 'order',
      resourceId: order.id,
      metadata: match as Prisma.InputJsonValue,
    },
  });
}

/**
 * An invitation goes to every package without an attempt on this order. A closed one
 * keeps the other packages of the refused business out, and leaves room for the others.
 */
export async function closeOtherPackages(
  tx: Prisma.TransactionClient,
  order: { id: string; serviceCatalogId: string },
  workspaceId: string | null,
  now: Date,
): Promise<void> {
  if (!workspaceId) return;
  const packages = await tx.providerServicePackage.findMany({
    where: { workspaceId, serviceCatalogId: order.serviceCatalogId },
    select: { id: true, providerId: true },
  });
  const attempts = await tx.offerMatchAttempt.findMany({
    where: { offerId: order.id, workspaceId },
    select: { packageId: true },
  });
  const known = new Set(attempts.map((attempt) => attempt.packageId));
  await tx.offerMatchAttempt.createMany({
    data: packages.filter((pkg) => !known.has(pkg.id)).map((pkg) => ({
      offerId: order.id,
      packageId: pkg.id,
      providerId: pkg.providerId,
      workspaceId,
      status: MatchAttemptStatus.superseded,
      score: 0,
      supersededAt: now,
    })),
  });
  // An open invitation of another package of the same business ends too.
  await tx.offerMatchAttempt.updateMany({
    where: {
      offerId: order.id,
      workspaceId,
      status: { in: [MatchAttemptStatus.invited, MatchAttemptStatus.accepted] },
    },
    data: { status: MatchAttemptStatus.superseded, supersededAt: now },
  });
}

/** Every package of the businesses the customer refused for this order. */
export async function refusedPackageIds(orderId: string): Promise<string[]> {
  const refusals = await prisma.auditLog.findMany({
    where: { resourceType: 'order', resourceId: orderId, action: MATCH_REFUSED_ACTION },
    select: { metadata: true },
  });
  const workspaceIds = refusals.flatMap(({ metadata }) => {
    const id = (metadata as { matchedWorkspaceId?: string | null } | null)?.matchedWorkspaceId;
    return id ? [id] : [];
  });
  if (workspaceIds.length === 0) return [];
  const packages = await prisma.providerServicePackage.findMany({
    where: { workspaceId: { in: workspaceIds } },
    select: { id: true },
  });
  return packages.map((pkg) => pkg.id);
}

/** Every package of the businesses that this search leaves out: refused by the customer, declined, or silent. */
export async function turnedDownPackageIds(orderId: string): Promise<string[]> {
  const silent = await prisma.offerMatchAttempt.findMany({
    where: { offerId: orderId, status: { in: [MatchAttemptStatus.declined, MatchAttemptStatus.expired] } },
    select: { workspaceId: true },
  });
  const theirs = await prisma.providerServicePackage.findMany({
    where: { workspaceId: { in: silent.map(({ workspaceId }) => workspaceId) } }, select: { id: true },
  });
  return [...new Set([...(await refusedPackageIds(orderId)), ...theirs.map(({ id }) => id)])];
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
 * The search saves the order by its id only, so nobody can cancel until it has ended.
 */
export async function searchAgain(orderId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${orderSearchLockKey(orderId)}, 0))`;
    if ((await prisma.order.count({ where: stillOpen(orderId) })) === 1) await search(orderId);
  }, { timeout: 30_000 });
}

/** A request in the customer's own words waits for the admin again: only a person chooses the business for it. */
export async function backToAdmin(orderId: string, tx: Prisma.TransactionClient = prisma): Promise<boolean> {
  const { count } = await tx.order.updateMany({
    where: { ...stillOpen(orderId), schemaSnapshot: { path: ['written'], equals: true } },
    data: { status: OrderStatus.submitted, phase: phaseFromStatus(OrderStatus.submitted), matchingExpiresAt: null, lastSubmitMatchOutcome: null },
  });
  return count === 1;
}

async function search(orderId: string): Promise<void> {
  if (await backToAdmin(orderId)) return;
  const strict = { propagateErrors: true };
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
  const attempts = await prisma.offerMatchAttempt.findMany({
    where: { offerId: orderId },
    select: { packageId: true },
  });
  const excludePackageIds = await turnedDownPackageIds(orderId);
  let outcome = 'no_eligible_providers';

  if ((await findEligiblePackagesForOffer(orderId, excludePackageIds, strict)).length > 0) {
    const result = await autoMatchOffer(orderId, { excludePackageIds, ...strict });
    if (result.matched) return;
    if (result.reason === 'capacity_exceeded') outcome = 'capacity_exceeded';
  }

  // Every package with an attempt is left out. Inviting nobody would close offers that are still open.
  const invitable = await findEligibleNegotiationPackagesForOffer(
    orderId,
    [...attempts.map((attempt) => attempt.packageId), ...(await fullPackagesOfChosen(order))],
    undefined,
    strict,
  );
  if (invitable.length > 0) {
    const { invitedCount } = await roundRobinInviteOffer(orderId, strict);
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
