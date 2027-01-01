import prisma from './db.js';

/**
 * Validates whether a workspace is currently open for walk-in bookings.
 * Uses the BusinessHours model (dedicated table, ADR-0065).
 *
 * Returns { isOpen: boolean, reason?: string }
 */
export async function isWorkspaceOpenForWalkIn(
  workspaceId: string,
): Promise<{ isOpen: boolean; reason?: string }> {
  const now = new Date();
  // Hours are kept as the business reads them on its own clock. The first place is Richmond Hill.
  const part = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Toronto', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map(({ type, value }) => [type, value]));
  const dayOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(part.weekday); // 0=Sunday, 6=Saturday
  const currentTime = `${part.hour}:${part.minute}`;

  const hours = await prisma.businessHours.findUnique({
    where: { workspaceId_dayOfWeek: { workspaceId, dayOfWeek } },
  });

  if (!hours) {
    // No hours configured → assume closed for walk-in
    return { isOpen: false, reason: 'Business hours not configured for this day' };
  }

  if (!hours.isOpen) {
    return { isOpen: false, reason: 'Business is closed on this day' };
  }

  if (currentTime < hours.openTime || currentTime >= hours.closeTime) {
    return {
      isOpen: false,
      reason: `Outside business hours (${hours.openTime} - ${hours.closeTime})`,
    };
  }

  return { isOpen: true };
}