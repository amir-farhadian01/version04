import type { Prisma } from '@prisma/client';

const staffTimeKey = (staffId: string): string => JSON.stringify(['staff-time', staffId]);

/** One at a time per person: whoever plans the time of somebody waits here, then reads what is planned. */
export async function lockStaffTime(tx: Prisma.TransactionClient, staffId: string): Promise<void> {
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${staffTimeKey(staffId)}, 0))`;
}

/**
 * The same lock for a serializable transaction, as its first statement. That one keeps reading
 * what was saved before it started, so waiting would show an old plan: false means try again.
 */
export async function tryLockStaffTime(tx: Prisma.TransactionClient, staffId: string): Promise<boolean> {
  const [lock] = await tx.$queryRaw<Array<{ free: boolean }>>`
    SELECT pg_try_advisory_xact_lock(hashtextextended(${staffTimeKey(staffId)}, 0)) AS free`;
  return lock?.free === true;
}
