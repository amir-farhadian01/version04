import prisma from './db.js';

function displayNameForUser(u: {
  displayName: string | null;
  firstName: string | null;
  lastName: string | null;
} | null): string | null {
  if (!u) return null;
  const d = u.displayName?.trim();
  if (d) return d;
  const parts = [u.firstName, u.lastName].filter(Boolean).join(' ').trim();
  return parts || null;
}

/**
 * NATS `orders.matched` — customer sees who was matched (auto or admin override).
 */
export async function notifyCustomerOrderMatchedFromEvent(data: unknown): Promise<void> {
  const orderId = typeof data === 'object' && data !== null && 'orderId' in data ? String((data as { orderId: unknown }).orderId) : '';
  if (!orderId) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      serviceCatalog: { select: { name: true } },
      matchedWorkspace: { select: { name: true } },
      matchedProvider: {
        select: { displayName: true, firstName: true, lastName: true },
      },
    },
  });
  if (!order) return;

  const workspaceName = order.matchedWorkspace?.name?.trim();
  const providerName = displayNameForUser(order.matchedProvider);
  const who = workspaceName || providerName || 'A provider';
  const service = order.serviceCatalog?.name?.trim() ?? 'your service request';

  await prisma.notification.create({
    data: {
      userId: order.customerId,
      title: 'Provider matched',
      message: `${who} was matched for ${service}. Open your order to confirm the booking.`,
      type: 'order_matched',
      link: `/orders/${order.id}`,
    },
  });
}

/**
 * NATS `orders.completed` — provider marked the job complete.
 */
export async function notifyCustomerOrderCompletedFromEvent(data: unknown): Promise<void> {
  const orderId = typeof data === 'object' && data !== null && 'orderId' in data ? String((data as { orderId: unknown }).orderId) : '';
  if (!orderId) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, customerId: true, serviceCatalog: { select: { name: true } } },
  });
  if (!order) return;

  const service = order.serviceCatalog?.name?.trim() ?? 'your order';

  await prisma.notification.create({
    data: {
      userId: order.customerId,
      title: 'Job marked complete',
      message: `The provider marked ${service} complete. You can leave a review when ready.`,
      type: 'order_completed',
      link: `/orders/${order.id}`,
    },
  });
}

/**
 * NATS `contracts.approved` — contract approved by the customer.
 */
export async function notifyCustomerContractApprovedFromEvent(data: unknown): Promise<void> {
  const orderId = typeof data === 'object' && data !== null && 'orderId' in data ? String((data as { orderId: unknown }).orderId) : '';
  if (!orderId) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, customerId: true, serviceCatalog: { select: { name: true } } },
  });
  if (!order) return;

  const service = order.serviceCatalog?.name?.trim() ?? 'your order';

  await prisma.notification.create({
    data: {
      userId: order.customerId,
      title: 'Contract approved',
      message: `The contract for ${service} is approved. The provider can start the work.`,
      type: 'contract_approved',
      link: `/orders/${order.id}?tab=contract`,
    },
  });
}

const orderPartiesSelect = {
  id: true,
  customerId: true,
  serviceCatalog: { select: { name: true } },
  matchedProviderId: true,
  matchedWorkspace: {
    select: { name: true, ownerId: true, members: { select: { userId: true, role: true } } },
  },
} as const;

/** The owner and the team of the chosen business; not its clients. */
export function businessUserIds(order: {
  matchedProviderId: string | null;
  matchedWorkspace: { ownerId: string; members: Array<{ userId: string; role: string }> } | null;
}): string[] {
  const team = (order.matchedWorkspace?.members ?? []).filter((member) => member.role !== 'client');
  return [...new Set([
    // A provider who left the business is no longer told about its orders.
    order.matchedWorkspace ? order.matchedWorkspace.ownerId : order.matchedProviderId,
    ...team.map((member) => member.userId),
  ])].filter((id): id is string => Boolean(id));
}

/**
 * Called directly (not via NATS) when the customer or the business cancels an order.
 * The other side learns who cancelled and why; the customer always gets a confirmation.
 */
export async function notifyOrderCancelled(data: {
  orderId: string;
  reason: string;
  cancelledBy: 'customer' | 'business';
  /** Businesses that accepted the invitation and waited for the choice of the customer. */
  waitingWorkspaceIds?: string[];
}): Promise<void> {
  const { orderId, reason, cancelledBy, waitingWorkspaceIds = [] } = data;
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: orderPartiesSelect });
  if (!order) return;

  const service = order.serviceCatalog?.name?.trim() ?? 'your order';
  const business = order.matchedWorkspace?.name?.trim() || 'the business';
  const notice = { title: 'Order cancelled', type: 'order_cancelled', link: `/orders/${order.id}` };
  const forBusiness = cancelledBy === 'customer' ? businessUserIds(order) : [];
  const waiting = waitingWorkspaceIds.length === 0 ? [] : await prisma.company.findMany({
    where: { id: { in: waitingWorkspaceIds } },
    select: { id: true, ownerId: true, members: { select: { userId: true, role: true } } },
  });
  const told = new Set([order.customerId, ...forBusiness]);
  const forWaiting = waiting.flatMap((workspace) =>
    businessUserIds({ matchedProviderId: null, matchedWorkspace: workspace })
      .filter((userId) => !told.has(userId))
      .map((userId) => ({ userId, link: `/business/${workspace.id}/messages` })));
  await prisma.notification.createMany({
    data: [
      {
        ...notice,
        userId: order.customerId,
        message: `Your order for ${service} was cancelled by ${cancelledBy === 'business' ? business : 'you'}. Reason: ${reason}`,
      },
      ...forBusiness
        .filter((userId) => userId !== order.customerId)
        .map((userId) => ({
          ...notice,
          userId,
          message: `The order for ${service} was cancelled by the customer. Reason: ${reason}`,
        })),
      // Without the reason: it can name details that only the chosen business receives.
      ...forWaiting.map((to) => ({
        ...notice,
        ...to,
        title: 'Request cancelled',
        message: `The customer cancelled the request for ${service} that you accepted. You do not have to keep the time free.`,
      })),
    ],
  });
}

/** Called directly (not via NATS) when the customer picks or confirms the business. */
export async function notifyBusinessBookingConfirmed(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: orderPartiesSelect });
  if (!order) return;

  const service = order.serviceCatalog?.name?.trim() ?? 'your service';
  await prisma.notification.createMany({
    data: businessUserIds(order).map((userId) => ({
      userId,
      title: 'Booking confirmed',
      message: `The customer confirmed the booking for ${service}. You can start the work at the agreed time.`,
      type: 'booking_confirmed',
      link: `/orders/${order.id}`,
    })),
  });
}

export type ContractEventName = 'sent' | 'approved' | 'rejected';

/** Called directly (not via NATS). A sent contract is for the customer, the answer for the business. */
export async function notifyContract(orderId: string, event: ContractEventName): Promise<void> {
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: orderPartiesSelect });
  if (!order) return;

  const service = order.serviceCatalog?.name?.trim() ?? 'your order';
  const business = order.matchedWorkspace?.name?.trim() || 'The business';
  const title = { sent: 'Contract to approve', approved: 'Contract approved', rejected: 'Contract declined' }[event];
  const message = {
    sent: `${business} sent a contract for ${service}. The work starts after you approve it.`,
    approved: `The customer approved the contract for ${service}. You can start the work at the agreed time.`,
    rejected: `The customer declined the contract for ${service}. Open the booking in your business to see why and send a new version.`,
  }[event];
  const to = event === 'sent' ? [order.customerId] : businessUserIds(order).filter((userId) => userId !== order.customerId);
  await prisma.notification.createMany({
    data: to.map((userId) => ({ userId, title, message, type: `contract_${event}`, link: `/orders/${order.id}?tab=contract` })),
  });
}

type Side = 'customer' | 'business';
type TimeChangeEvent = 'proposed' | 'accepted' | 'declined' | 'withdrawn';

/**
 * Called directly (not via NATS) for a proposal to change the time of a booking. An accepted
 * time goes to both sides, everything else to the side that did not act. The texts name no
 * time: only the page of the order knows the time zone of its reader.
 */
export async function notifyBookingTime(data: {
  orderId: string;
  event: TimeChangeEvent;
  by: Side;
  planReleased?: boolean;
  deliveryUnchanged?: boolean;
}): Promise<void> {
  const { orderId, event, by } = data;
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: orderPartiesSelect });
  if (!order) return;

  const service = order.serviceCatalog?.name?.trim() ?? 'your booking';
  const actor = by === 'customer' ? 'The customer' : order.matchedWorkspace?.name?.trim() || 'The business';
  const title = {
    proposed: 'New time proposed',
    accepted: 'Booking time changed',
    declined: 'Proposed time declined',
    withdrawn: 'Proposed time withdrawn',
  }[event];
  const message = {
    proposed: `${actor} proposes another time for ${service}. The current time stays until you accept. Open the order to answer.`,
    accepted: `${service} has a new time that both sides agreed to. Open the order to see it.`,
    declined: `${actor} declined the new time for ${service}. The booking keeps its current time.`,
    withdrawn: `${actor} withdrew the new time for ${service}. The booking keeps its current time.`,
  }[event];
  const plan = [
    data.planReleased ? ' Some planned time could not move with it and was released: plan it again.' : '',
    data.deliveryUnchanged ? ' The planned delivery did not move: check it with the driver.' : '',
  ].join('');

  const everyone = event === 'accepted';
  const customer = everyone || by === 'business' ? [{ userId: order.customerId, message }] : [];
  const business = everyone || by === 'customer'
    ? businessUserIds(order)
      .filter((userId) => userId !== order.customerId)
      .map((userId) => ({ userId, message: message + plan }))
    : [];
  await prisma.notification.createMany({
    data: [...customer, ...business].map((to) => ({ ...to, title, type: `booking_time_${event}`, link: `/orders/${order.id}` })),
  });
}

/**
 * NATS `order.status.changed` — job started (contracted or paid → in_progress).
 */
export async function notifyCustomerJobStartedFromEvent(data: unknown): Promise<void> {
  const orderId = typeof data === 'object' && data !== null && 'orderId' in data ? String((data as { orderId: unknown }).orderId) : '';
  if (!orderId) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, customerId: true, serviceCatalog: { select: { name: true } } },
  });
  if (!order) return;

  const service = order.serviceCatalog?.name?.trim() ?? 'your order';

  await prisma.notification.create({
    data: {
      userId: order.customerId,
      title: 'Job started',
      message: `The provider has started working on ${service}. You can track progress in the order details.`,
      type: 'order_job_started',
      link: `/orders/${order.id}`,
    },
  });
}

/**
 * NATS `quotes.sent` — provider sent a quote to the customer.
 */
export async function notifyCustomerQuoteSentFromEvent(data: unknown): Promise<void> {
  const orderId = typeof data === 'object' && data !== null && 'orderId' in data ? String((data as { orderId: unknown }).orderId) : '';
  if (!orderId) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, customerId: true, serviceCatalog: { select: { name: true } } },
  });
  if (!order) return;

  const service = order.serviceCatalog?.name?.trim() ?? 'your service request';

  await prisma.notification.create({
    data: {
      userId: order.customerId,
      title: 'New Quote Received',
      message: `A provider has sent you a quote for ${service}.`,
      type: 'quote_sent',
      link: `/orders/${order.id}/quotes`,
    },
  });
}

/**
 * NATS `quotes.accepted` — customer accepted a provider's quote.
 */
export async function notifyProviderQuoteAcceptedFromEvent(data: unknown): Promise<void> {
  const quoteId = typeof data === 'object' && data !== null && 'quoteId' in data ? String((data as { quoteId: unknown }).quoteId) : '';
  if (!quoteId) return;

  const quote = await prisma.quote.findUnique({
    where: { id: quoteId },
    include: {
      order: { select: { id: true } },
      workspace: {
        select: {
          ownerId: true,
          members: { where: { role: { not: 'client' } }, select: { userId: true } },
        },
      },
    },
  });
  if (!quote) return;

  const orderId = quote.order.id;

  // Collect all provider user IDs from workspace owner + members
  const providerUserIds = new Set<string>();
  if (quote.workspace?.ownerId) providerUserIds.add(quote.workspace.ownerId);
  if (quote.workspace?.members) {
    for (const m of quote.workspace.members) {
      if (m.userId) providerUserIds.add(m.userId);
    }
  }

  for (const userId of providerUserIds) {
    await prisma.notification.create({
      data: {
        userId,
        title: 'Quote Accepted',
        message: 'Your quote has been accepted and the order is now contracted.',
        type: 'quote_accepted',
        link: `/orders/${orderId}`,
      },
    });
  }
}

/**
 * NATS `quotes.rejected` — customer rejected a provider's quote.
 */
export async function notifyProviderQuoteRejectedFromEvent(data: unknown): Promise<void> {
  const quoteId = typeof data === 'object' && data !== null && 'quoteId' in data ? String((data as { quoteId: unknown }).quoteId) : '';
  if (!quoteId) return;

  const quote = await prisma.quote.findUnique({
    where: { id: quoteId },
    include: {
      order: { select: { id: true } },
      workspace: {
        select: {
          ownerId: true,
          members: { where: { role: { not: 'client' } }, select: { userId: true } },
        },
      },
    },
  });
  if (!quote) return;

  const orderId = quote.order.id;

  // Collect all provider user IDs from workspace owner + members
  const providerUserIds = new Set<string>();
  if (quote.workspace?.ownerId) providerUserIds.add(quote.workspace.ownerId);
  if (quote.workspace?.members) {
    for (const m of quote.workspace.members) {
      if (m.userId) providerUserIds.add(m.userId);
    }
  }

  for (const userId of providerUserIds) {
    await prisma.notification.create({
      data: {
        userId,
        title: 'Quote Declined',
        message: 'Your quote was declined. The order is open for other providers.',
        type: 'quote_rejected',
        link: `/orders/${orderId}`,
      },
    });
  }
}

/**
 * NATS `payment.captured` — customer payment was captured successfully.
 */
export async function notifyPaymentCapturedFromEvent(data: unknown): Promise<void> {
  const orderId = typeof data === 'object' && data !== null && 'orderId' in data ? String((data as { orderId: unknown }).orderId) : '';
  if (!orderId) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, customerId: true, serviceCatalog: { select: { name: true } } },
  });
  if (!order) return;

  const service = order.serviceCatalog?.name?.trim() ?? 'your order';

  await prisma.notification.create({
    data: {
      userId: order.customerId,
      title: 'Payment captured',
      message: `Your payment for ${service} has been captured successfully.`,
      type: 'payment_captured',
      link: `/orders/${order.id}`,
    },
  });
}

/**
 * Called directly (not via NATS) when payment is captured.
 * Creates a notification for the customer and publishes a NATS event.
 */
export async function notifyPaymentCaptured(orderId: string, amount: number): Promise<void> {
  if (!orderId) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, customerId: true, serviceCatalog: { select: { name: true } } },
  });
  if (!order) return;

  const service = order.serviceCatalog?.name?.trim() ?? 'your order';

  await prisma.notification.create({
    data: {
      userId: order.customerId,
      title: 'Payment captured',
      message: `Your payment of $${(amount / 100).toFixed(2)} for ${service} has been captured successfully.`,
      type: 'payment_captured',
      link: `/orders/${order.id}`,
    },
  });

  try {
    const { publish } = await import('./bus.js');
    await publish('payment.captured', { orderId, amount });
  } catch {
    // NATS is optional
  }
}

/**
 * NATS `escrow.released` — escrow funds released to the provider.
 */
export async function notifyEscrowReleasedFromEvent(data: unknown): Promise<void> {
  const orderId = typeof data === 'object' && data !== null && 'orderId' in data ? String((data as { orderId: unknown }).orderId) : '';
  if (!orderId) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      matchedProviderId: true,
      matchedWorkspace: {
        select: {
          ownerId: true,
          members: { where: { role: { not: 'client' } }, select: { userId: true } },
        },
      },
    },
  });
  if (!order) return;

  // Collect all provider user IDs from workspace owner + members
  const providerUserIds = new Set<string>();
  if (order.matchedProviderId && !order.matchedWorkspace) providerUserIds.add(order.matchedProviderId);
  if (order.matchedWorkspace?.ownerId) providerUserIds.add(order.matchedWorkspace.ownerId);
  if (order.matchedWorkspace?.members) {
    for (const m of order.matchedWorkspace.members) {
      if (m.userId) providerUserIds.add(m.userId);
    }
  }

  for (const userId of providerUserIds) {
    await prisma.notification.create({
      data: {
        userId,
        title: 'Escrow released',
        message: 'Escrow funds for a completed order have been released to your account.',
        type: 'escrow_released',
        link: `/orders/${orderId}`,
      },
    });
  }
}

/**
 * Called directly (not via NATS) when escrow is released.
 * Creates a notification for the provider and publishes a NATS event.
 */
export async function notifyEscrowReleased(orderId: string, amount: number): Promise<void> {
  if (!orderId) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      matchedProviderId: true,
      matchedWorkspace: {
        select: {
          ownerId: true,
          members: { where: { role: { not: 'client' } }, select: { userId: true } },
        },
      },
    },
  });
  if (!order) return;

  // Collect all provider user IDs from workspace owner + members
  const providerUserIds = new Set<string>();
  if (order.matchedProviderId && !order.matchedWorkspace) providerUserIds.add(order.matchedProviderId);
  if (order.matchedWorkspace?.ownerId) providerUserIds.add(order.matchedWorkspace.ownerId);
  if (order.matchedWorkspace?.members) {
    for (const m of order.matchedWorkspace.members) {
      if (m.userId) providerUserIds.add(m.userId);
    }
  }

  for (const userId of providerUserIds) {
    await prisma.notification.create({
      data: {
        userId,
        title: 'Escrow released',
        message: `Escrow funds of $${(amount / 100).toFixed(2)} for a completed order have been released to your account.`,
        type: 'escrow_released',
        link: `/orders/${orderId}`,
      },
    });
  }

  try {
    const { publish } = await import('./bus.js');
    await publish('escrow.released', { orderId, amount });
  } catch {
    // NATS is optional
  }
}

/**
 * NATS `payment.refunded` — customer payment was refunded.
 */
export async function notifyPaymentRefundedFromEvent(data: unknown): Promise<void> {
  const orderId = typeof data === 'object' && data !== null && 'orderId' in data ? String((data as { orderId: unknown }).orderId) : '';
  if (!orderId) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, customerId: true, serviceCatalog: { select: { name: true } } },
  });
  if (!order) return;

  const service = order.serviceCatalog?.name?.trim() ?? 'your order';

  await prisma.notification.create({
    data: {
      userId: order.customerId,
      title: 'Payment refunded',
      message: `Your payment for ${service} has been refunded.`,
      type: 'payment_refunded',
      link: `/orders/${order.id}`,
    },
  });
}

/**
 * Called directly (not via NATS) when payment is refunded.
 * Creates a notification for the customer and publishes a NATS event.
 */
export async function notifyPaymentRefunded(orderId: string, amount: number, reason?: string): Promise<void> {
  if (!orderId) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, customerId: true, serviceCatalog: { select: { name: true } } },
  });
  if (!order) return;

  const service = order.serviceCatalog?.name?.trim() ?? 'your order';
  const reasonSuffix = reason ? ` Reason: ${reason}` : '';

  await prisma.notification.create({
    data: {
      userId: order.customerId,
      title: 'Payment refunded',
      message: `Your payment of $${(amount / 100).toFixed(2)} for ${service} has been refunded.${reasonSuffix}`,
      type: 'payment_refunded',
      link: `/orders/${order.id}`,
    },
  });

  try {
    const { publish } = await import('./bus.js');
    await publish('payment.refunded', { orderId, amount, reason });
  } catch {
    // NATS is optional
  }
}

/**
 * NATS `payment.failed` — customer payment failed.
 */
export async function notifyPaymentFailedFromEvent(data: unknown): Promise<void> {
  const orderId = typeof data === 'object' && data !== null && 'orderId' in data ? String((data as { orderId: unknown }).orderId) : '';
  if (!orderId) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, customerId: true, serviceCatalog: { select: { name: true } } },
  });
  if (!order) return;

  const service = order.serviceCatalog?.name?.trim() ?? 'your order';

  await prisma.notification.create({
    data: {
      userId: order.customerId,
      title: 'Payment failed',
      message: `Your payment for ${service} has failed. Please check your payment method and try again.`,
      type: 'payment_failed',
      link: `/orders/${order.id}`,
    },
  });
}

/**
 * Called directly (not via NATS) when payment fails.
 * Creates a notification for the customer and publishes a NATS event.
 */
export async function notifyPaymentFailed(orderId: string, amount: number, error?: string): Promise<void> {
  if (!orderId) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, customerId: true, serviceCatalog: { select: { name: true } } },
  });
  if (!order) return;

  const service = order.serviceCatalog?.name?.trim() ?? 'your order';
  const errorSuffix = error ? ` Error: ${error}` : '';

  await prisma.notification.create({
    data: {
      userId: order.customerId,
      title: 'Payment failed',
      message: `Your payment of $${(amount / 100).toFixed(2)} for ${service} has failed. Please check your payment method and try again.${errorSuffix}`,
      type: 'payment_failed',
      link: `/orders/${order.id}`,
    },
  });

  try {
    const { publish } = await import('./bus.js');
    await publish('payment.failed', { orderId, amount, error });
  } catch {
    // NATS is optional
  }
}
