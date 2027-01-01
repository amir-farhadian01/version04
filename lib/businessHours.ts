import prisma from './db.js';
import { LATEST_NEXT_DAY_CLOSE } from './businessDetails.js';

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

  const dayHours = (day: number) => prisma.businessHours.findUnique({
    where: { workspaceId_dayOfWeek: { workspaceId, dayOfWeek: day } },
  });
  // A closing time before the opening time is on the next day.
  const pastMidnight = (day: { openTime: string; closeTime: string }) => day.closeTime < day.openTime && day.closeTime <= LATEST_NEXT_DAY_CLOSE;

  // Early in the morning the business may still be open from the evening before.
  const evening = await dayHours((dayOfWeek + 6) % 7);
  if (evening?.isOpen && pastMidnight(evening) && currentTime < evening.closeTime) return { isOpen: true };

  const hours = await dayHours(dayOfWeek);

  if (!hours) {
    // No hours configured → assume closed for walk-in
    return { isOpen: false, reason: 'Business hours not configured for this day' };
  }

  if (!hours.isOpen) {
    return { isOpen: false, reason: 'Business is closed on this day' };
  }

  if (currentTime < hours.openTime || (!pastMidnight(hours) && currentTime >= hours.closeTime)) {
    return {
      isOpen: false,
      reason: `Outside business hours (${hours.openTime} - ${hours.closeTime})`,
    };
  }

  return { isOpen: true };
}
