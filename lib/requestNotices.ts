import { MatchAttemptStatus, OrderStatus } from '@prisma/client';
import prisma from './db.js';
import { expireStaleAttempts as expireAndReplace } from './matching/roundRobin.js';
import { recordNobodyFound, searchAgain } from './matchRefusal.js';
import { chosenPackageId } from './rebooking.js';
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
  const stale = await prisma.offerMatchAttempt.findFirst({
    where: { offerId: orderId, status: MatchAttemptStatus.invited, expiresAt: { lt: new Date() } },
    select: { offer: { select: { serviceCatalogId: true, customerPicks: true } } },
  });
  if (!stale) return { expiredCount: 0, replaced: 0, chosenExpired: false };
  const chosen = await chosenPackageId(stale.offer);
  const result = await expireAndReplace(orderId, chosen);
  if (result.chosenExpired && chosen) await askTheOthers(orderId, chosen);
  else if (result.replaced > 0) await tellBusinessesOfRequest(orderId);
  return result;
}

/** The business that the customer chose said no, or nothing: the customer is told, and the others are searched. True when one was found. */
export async function askTheOthers(orderId: string, chosenPackage: string): Promise<boolean> {
  try {
    await searchAgain(orderId);
  } catch (err) {
    console.error('Search after the chosen business failed:', err);
    await recordNobodyFound(orderId, 'match_error');
  }
  await tellCustomerChosenSaidNo(orderId, chosenPackage);
  await tellBusinessesOfRequest(orderId);
  return (await prisma.offerMatchAttempt.count({
    where: { offerId: orderId, status: { in: [MatchAttemptStatus.invited, MatchAttemptStatus.matched] } },
  })) > 0;
}

async function tellCustomerChosenSaidNo(orderId: string, chosenPackage: string): Promise<void> {
  try {
    const [order, pkg] = await Promise.all([
      prisma.order.findUniqueOrThrow({ where: { id: orderId }, select: { customerId: true } }),
      prisma.providerServicePackage.findUniqueOrThrow({ where: { id: chosenPackage }, select: { workspace: { select: { name: true } } } }),
    ]);
    await prisma.notification.create({
      data: {
        userId: order.customerId,
        title: `${pkg.workspace.name} cannot take your request`,
        message: 'We ask other businesses now. Nothing is booked before you confirm.',
        type: 'order_chosen_unavailable',
        link: `/orders/${orderId}`,
      },
    });
  } catch (err) {
    console.error('Could not tell the customer about the chosen business:', err);
  }
}
