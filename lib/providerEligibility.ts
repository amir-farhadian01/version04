import type { Prisma } from '@prisma/client';

/**
 * The business behind a booking may have lost its eligibility since it was
 * matched. These are the package, business and provider rules of
 * `lib/matching/eligibility.ts`; keep both in step. Distance, booking mode and
 * scoring belong to matching only and are deliberately not repeated here.
 */
export type BookingParty = {
  packageId: string | null;
  providerId: string | null;
  workspaceId: string | null;
};

export class ProviderNotEligibleError extends Error {
  constructor() {
    super('Provider is not eligible for a booking');
    this.name = 'ProviderNotEligibleError';
  }
}

/** Body of the 409 answer. It does not say which rule failed: that is private to the business. */
export const PROVIDER_NOT_ELIGIBLE_RESPONSE = {
  code: 'PROVIDER_NOT_ELIGIBLE',
  message: 'This business is not available for booking right now. Another business can be chosen.',
} as const;

const ELIGIBLE_WORKSPACE = { kycStatus: 'verified' } satisfies Prisma.CompanyWhereInput;
const ELIGIBLE_PROVIDER = { isVerified: true, status: 'active' } satisfies Prisma.UserWhereInput;

type BookablePackage = { maxDailyBookings: number; durationMinutes: number | null; finalPrice: number; currency: string };

/**
 * A suspension or a change of the package at the same moment is saved before this check
 * or after the booking, never in between. Bookings do not wait for each other here.
 */
async function holdParty(
  tx: Prisma.TransactionClient,
  { packageId, providerId, workspaceId }: { packageId?: string; providerId: string; workspaceId: string },
): Promise<void> {
  if (packageId) await tx.$queryRaw`SELECT 1 FROM "ProviderServicePackage" WHERE id = ${packageId} FOR SHARE`;
  await tx.$queryRaw`SELECT 1 FROM "Company" WHERE id = ${workspaceId} FOR SHARE`;
  await tx.$queryRaw`SELECT 1 FROM "User" WHERE id = ${providerId} FOR SHARE`;
}

/** Returns the package when it can be booked now; throws `ProviderNotEligibleError` otherwise. */
export async function requireBookablePackage(
  tx: Prisma.TransactionClient,
  party: { packageId: string; providerId: string; workspaceId: string },
): Promise<BookablePackage> {
  await holdParty(tx, party);
  const pkg = await tx.providerServicePackage.findFirst({
    where: {
      id: party.packageId,
      providerId: party.providerId,
      workspaceId: party.workspaceId,
      isActive: true,
      archivedAt: null,
      workspace: ELIGIBLE_WORKSPACE,
      provider: ELIGIBLE_PROVIDER,
    },
    select: { maxDailyBookings: true, durationMinutes: true, finalPrice: true, currency: true },
  });
  if (!pkg) throw new ProviderNotEligibleError();
  return pkg;
}

/**
 * Same check for an order that already names its business. A custom bundle has
 * no single package, so only the business and the provider are checked there.
 * Returns the package, if there is one.
 */
export async function assertBookingPartyEligible(
  tx: Prisma.TransactionClient,
  { packageId, providerId, workspaceId }: BookingParty,
): Promise<BookablePackage | null> {
  if (!providerId || !workspaceId) throw new ProviderNotEligibleError();
  if (packageId) {
    return requireBookablePackage(tx, { packageId, providerId, workspaceId });
  }
  await holdParty(tx, { providerId, workspaceId });
  const workspaces = await tx.company.count({ where: { id: workspaceId, ...ELIGIBLE_WORKSPACE } });
  const providers = await tx.user.count({ where: { id: providerId, ...ELIGIBLE_PROVIDER } });
  if (workspaces === 0 || providers === 0) throw new ProviderNotEligibleError();
  return null;
}
