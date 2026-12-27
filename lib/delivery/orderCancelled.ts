import type { FulfillmentStatus, Prisma } from '@prisma/client';

/** Until the driver has the goods. What is on its way is ended by the business and the driver. */
const NOT_PICKED_UP: FulfillmentStatus[] = ['unassigned', 'assigned', 'accepted'];

/**
 * The delivery of a cancelled order ends with it, and the driver gets the planned time back.
 * False when the driver changed it at the same moment: the caller reads the order again.
 */
export async function cancelDeliveryOfOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
  actorId: string,
  now: Date,
): Promise<boolean> {
  const fulfillment = await tx.fulfillment.findUnique({
    where: { orderId },
    include: { currentAssignment: { include: { businessDriver: { select: { userId: true } } } } },
  });
  if (!fulfillment || !NOT_PICKED_UP.includes(fulfillment.status)) return true;
  const ended = await tx.fulfillment.updateMany({
    where: { id: fulfillment.id, version: fulfillment.version },
    data: { status: 'cancelled', terminalAt: now, version: { increment: 1 } },
  });
  if (ended.count !== 1) return false;
  const assignment = fulfillment.currentAssignment;
  if (assignment) {
    await tx.deliveryAssignment.update({
      where: { id: assignment.id },
      data: {
        status: 'cancelled',
        cancelledAt: now,
        outcomeById: actorId,
        reasonCode: 'order_cancelled',
        version: { increment: 1 },
        ...(assignment.staffSlotBlockId ? { staffSlotBlockId: null, reservationReleasedAt: now } : {}),
      },
    });
    if (assignment.staffSlotBlockId) await tx.staffSlotBlock.deleteMany({ where: { id: assignment.staffSlotBlockId } });
    await tx.notification.create({
      data: {
        userId: assignment.businessDriver.userId,
        title: 'Delivery cancelled',
        message: 'The order of a delivery that was planned for you was cancelled. That time is free again.',
        type: 'delivery',
        link: '/driver/deliveries',
      },
    });
  }
  await tx.auditLog.create({
    data: {
      actorId,
      action: 'fulfillment.cancelled',
      resourceType: 'Fulfillment',
      resourceId: fulfillment.id,
      metadata: { workspaceId: fulfillment.workspaceId, from: fulfillment.status, to: 'cancelled', reason: 'order_cancelled' },
    },
  });
  return true;
}
