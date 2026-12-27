const FLEXIBLE_TIMES: Record<string, string> = {
  asap: 'As soon as possible',
  this_week: 'This week',
}

/** The agreed time of a booking, or how flexible the customer is when no time is set. */
export function bookingTime(scheduledAt: string | null | undefined, flexibility?: string | null): string {
  if (scheduledAt) return new Date(scheduledAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
  return FLEXIBLE_TIMES[flexibility ?? ''] ?? 'To be agreed'
}
