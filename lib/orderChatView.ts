import { MatchAttemptStatus, type Prisma } from '@prisma/client';
import prisma from './db.js';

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
  const ends = released.flatMap(({ supersededAt, respondedAt }) => {
    const end = supersededAt ?? respondedAt;
    return end ? [end.getTime()] : [];
  });
  return ends.length ? { AND: [{ createdAt: { gt: new Date(Math.max(...ends)) } }] } : {};
}
