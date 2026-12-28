import { MatchAttemptStatus, OrderStatus } from '@prisma/client';
import prisma from './db.js';
import { expireStaleAttempts as expireAndReplace } from './matching/roundRobin.js';
import { businessUserIds } from './orderLifecycleNotifications.js';

const OPEN_STATUSES = [OrderStatus.submitted, OrderStatus.matching, OrderStatus.matched];

/**
 * Tells each business that holds an open request about it, once. Call it after every search for a business.
 * The search has ended by then, so a notice that fails is only logged.
 */
export async function tellBusinessesOfRequest(orderId: string): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      // Two searches can end together: each business still gets one notice.
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${`request-notice:${orderId}`}, 0))`;
      const order = await tx.order.findFirst({
        where: { id: orderId, status: { in: OPEN_STATUSES } },
        select: {
          customerId: true,
          serviceCatalog: { select: { name: true } },
          matchAttempts: {
            where: { status: { in: [MatchAttemptStatus.invited, MatchAttemptStatus.matched] } },
            select: {
              status: true,
              workspace: { select: { id: true, ownerId: true, members: { select: { userId: true, role: true } } } },
            },
          },
        },
      });
      if (!order) return;

      const service = order.serviceCatalog?.name?.trim() ?? 'your service';
      const notices = order.matchAttempts.flatMap(({ status, workspace }) =>
        businessUserIds({ matchedProviderId: null, matchedWorkspace: workspace })
          .filter((userId) => userId !== order.customerId)
          .map((userId) => ({
            userId,
            title: 'New request',
            message: status === MatchAttemptStatus.invited
              ? `A customer nearby asks for ${service}. Open it to accept or decline.`
              : `A customer nearby asks for ${service}. We will tell you when they confirm the booking.`,
            type: 'request',
            link: `/business/${workspace.id}/messages?order=${orderId}`,
          })));
      const links = [...new Set(notices.map(({ link }) => link))];
      const told = new Set((await tx.notification.findMany({
        where: { link: { in: links }, type: 'request' },
        select: { userId: true, link: true },
      })).map(({ userId, link }) => `${userId} ${link}`));
      const fresh = new Map(notices.map((notice) => [`${notice.userId} ${notice.link}`, notice]));
      for (const key of told) fresh.delete(key);
      if (fresh.size > 0) await tx.notification.createMany({ data: [...fresh.values()] });
    });
  } catch (err) {
    console.error('Could not tell the businesses about a request:', err);
  }
}

/** Ends invitations that ran out. The business that gets the place of another one is told. */
export async function expireStaleAttempts(orderId: string): ReturnType<typeof expireAndReplace> {
  const result = await expireAndReplace(orderId);
  if (result.replaced > 0) await tellBusinessesOfRequest(orderId);
  return result;
}
