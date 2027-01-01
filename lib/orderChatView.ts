import { MatchAttemptStatus, type Prisma } from '@prisma/client';
import prisma from './db.js';
import { MATCH_OVERRIDE_ACTION, MATCH_REFUSED_ACTION } from './orderJob.js';

/**
 * One order has one thread, so a business that gets the order after another one must not read
 * what was written before that one was released, in the chat or in a contract made from it.
 * The customer and the support team read everything.
 */
export async function messagesOpenToBusiness(
  orderId: string,
  workspaceIds: string[],
): Promise<Prisma.OrderChatMessageWhereInput> {
  const released = await prisma.offerMatchAttempt.findMany({
    where: {
      offerId: orderId,
      workspaceId: { notIn: workspaceIds },
      matchedAt: { not: null },
      status: { not: MatchAttemptStatus.matched },
    },
    select: { supersededAt: true, respondedAt: true },
  });
  // A walk-in order has no match attempt: only the audit log says that its business changed.
  const changes = await prisma.auditLog.findMany({
    where: { resourceType: 'order', resourceId: orderId, action: { in: [MATCH_OVERRIDE_ACTION, MATCH_REFUSED_ACTION] } },
    select: { action: true, timestamp: true, metadata: true },
  });
  const ends = released.flatMap(({ supersededAt, respondedAt }) => {
    const end = supersededAt ?? respondedAt;
    return end ? [end.getTime()] : [];
  });
  for (const { action, timestamp, metadata } of changes) {
    const refused = (metadata as { matchedWorkspaceId?: string | null } | null)?.matchedWorkspaceId;
    // An override does not say who had the order before, so it hides the earlier chat from everybody.
    if (action === MATCH_REFUSED_ACTION && refused && workspaceIds.includes(refused)) continue;
    ends.push(timestamp.getTime());
  }
  return ends.length ? { AND: [{ createdAt: { gt: new Date(Math.max(...ends)) } }] } : {};
}
