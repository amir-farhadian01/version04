import { MatchAttemptStatus, OrderStatus } from '@prisma/client';
import prisma from './db.js';
import { expireStaleAttempts as expireAndReplace } from './matching/roundRobin.js';
import { chosenPackage } from './chosenBusiness.js';
import { closeOtherPackages, recordNobodyFound, searchAgain } from './matchRefusal.js';
import { SEARCHING } from './openOrder.js';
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

async function chosenOf(orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { serviceCatalogId: true, customerPicks: true } });
  return order && chosenPackage(order);
}

/** Ends invitations that ran out. The business that gets the place of another one is told. */
export async function expireStaleAttempts(orderId: string): ReturnType<typeof expireAndReplace> {
  const result = await expireAndReplace(orderId, async () => (await chosenOf(orderId))?.id ?? null);
  if (result.chosenExpired) await askTheOthers(orderId);
  else if (result.replaced > 0) await tellBusinessesOfRequest(orderId);
  return result;
}

/**
 * For the timer that closes requests. True while the request goes on from the business that was asked alone
 * to the others, so that it is not closed; a search that somebody else has just begun gets five minutes.
 */
export async function goesOnFromChosen(orderId: string): Promise<boolean> {
  const chosen = await chosenOf(orderId);
  if (!chosen) return false;
  const attempts = await prisma.offerMatchAttempt.findMany({
    where: { offerId: orderId }, select: { packageId: true, workspaceId: true, status: true, respondedAt: true },
  });
  const alone = attempts.find(({ packageId }) => packageId === chosen.id);
  if (!alone || attempts.some(({ workspaceId }) => workspaceId !== chosen.workspace.id)) return false;
  if (alone.status === MatchAttemptStatus.invited) {
    await expireStaleAttempts(orderId);
    return true;
  }
  if (alone.status !== MatchAttemptStatus.expired && alone.status !== MatchAttemptStatus.declined) return false;
  if (!alone.respondedAt || alone.respondedAt.getTime() < Date.now() - 5 * 60_000) await askTheOthers(orderId);
  return true;
}

/**
 * After a business said no: when it is the one that the customer chose, the others are searched.
 * Null when it was another business; otherwise whether somebody was found.
 */
export async function afterNoOfChosen(orderId: string, packageId: string): Promise<boolean | null> {
  return (await chosenOf(orderId))?.id === packageId ? askTheOthers(orderId) : null;
}

async function askTheOthers(orderId: string): Promise<boolean> {
  try {
    const order = await prisma.order.findFirst({
      where: { id: orderId, status: { in: [...SEARCHING] }, matchedProviderId: null },
      select: { id: true, customerId: true, serviceCatalogId: true, customerPicks: true },
    });
    const chosen = order && await chosenPackage(order);
    if (!chosen) return false;
    // None of its other packages either.
    await prisma.$transaction((tx) => closeOtherPackages(tx, order, chosen.workspace.id, new Date()));
    try {
      await searchAgain(orderId);
    } catch (err) {
      console.error('Search after the chosen business failed:', err);
      await recordNobodyFound(orderId, 'match_error');
    }
    const found = (await prisma.offerMatchAttempt.count({
      where: { offerId: orderId, status: { in: [MatchAttemptStatus.invited, MatchAttemptStatus.matched] } },
    })) > 0;
    await tellCustomerChosenSaidNo(order, chosen.workspace.name, found);
    await tellBusinessesOfRequest(orderId);
    return found;
  } catch (err) {
    // The answer of the business is saved already.
    console.error('Could not ask the other businesses:', err);
    return false;
  }
}

async function tellCustomerChosenSaidNo(order: { id: string; customerId: string }, businessName: string, found: boolean): Promise<void> {
  try {
    await prisma.notification.create({
      data: {
        userId: order.customerId,
        title: `${businessName} cannot take your request`,
        message: found
          ? 'We asked other businesses. Nothing is booked before you confirm.'
          : 'No other business is available right now. Your request is saved.',
        type: 'order_chosen_unavailable',
        link: `/orders/${order.id}`,
      },
    });
  } catch (err) {
    console.error('Could not tell the customer about the chosen business:', err);
  }
}
