import { haversineDistance } from './locationCache.js';
import prisma from './db.js';

/**
 * Checks if there is a signed contract (order status >= 'contracted')
 * between a user and a provider workspace.
 */
export async function hasContractedOrderWithWorkspace(
  userId: string,
  workspaceId: string,
): Promise<boolean> {
  try {
    const count = await prisma.order.count({
      where: {
        customerId: userId,
        matchedWorkspaceId: workspaceId,
        status: {
          in: [
            'contracted',
            'paid',
            'in_progress',
            'completed',
            'disputed',
            'closed',
          ],
        },
      },
    });
    return count > 0;
  } catch {
    return false;
  }
}

/**
 * Checks if there is a signed contract (order status >= 'contracted')
 * between a user and a specific provider (by userId).
 */
export async function hasContractedOrder(
  userId: string,
  providerId: string,
): Promise<boolean> {
  try {
    const count = await prisma.order.count({
      where: {
        customerId: userId,
        matchedProviderId: providerId,
        status: {
          in: [
            'contracted',
            'paid',
            'in_progress',
            'completed',
            'disputed',
            'closed',
          ],
        },
      },
    });
    return count > 0;
  } catch {
    return false;
  }
}

/**
 * Checks if the requesting user is an admin (platform_admin or owner).
 */
export function isAdminRole(role: string | undefined): boolean {
  if (!role) return false;
  return ['platform_admin', 'owner', 'support', 'finance'].includes(role);
}

/**
 * Fields that are safe to expose publicly (without a contract).
 */
export const PUBLIC_COMPANY_FIELDS = [
  'id',
  'name',
  'slug',
  'slogan',
  'about',
  'logoUrl',
  'coverImageUrl',
  'type',
  'kycStatus',
  'location',
  'createdAt',
  'updatedAt',
] as const;

/**
 * Contact fields that should only be visible after a contract is signed.
 */
export const CONTACT_FIELDS = [
  'phone',
  'address',
  'website',
  'socialLinks',
] as const;

interface Named {
  displayName: string | null;
  firstName: string | null;
}

/** What everybody may read of a person's name: the first name only. */
export function publicName(person: Named) {
  const first = person.firstName?.trim() || person.displayName?.trim().split(/\s+/)[0] || null;
  return { displayName: first, firstName: first, lastName: null };
}

/** About one kilometre: enough for "near me", and not the front door of somebody who works from home. */
export function roughLocation(location: unknown): { lat: number | null; lng: number | null } | null {
  if (!location || typeof location !== 'object') return null;
  const { lat, lng } = location as { lat?: unknown; lng?: unknown };
  const round = (value: unknown) => (typeof value === 'number' ? Math.round(value * 100) / 100 : null);
  return { lat: round(lat), lng: round(lng) };
}

/**
 * How far a business is from the place of a request, for the customer. Measured from the rough place:
 * exact distances from a few places of their choice would give the exact address away.
 */
export function roughDistanceKm(
  order: { locationLat: number | null; locationLng: number | null },
  location: unknown,
): number | null {
  const place = roughLocation(location);
  if (order.locationLat == null || order.locationLng == null || place?.lat == null || place.lng == null) return null;
  return haversineDistance(order.locationLat, order.locationLng, place.lat, place.lng) / 1000;
}
