import type { UserRole } from '@prisma/client';

const MANAGERS: readonly string[] = ['owner', 'platform_admin'];
const TEAM: readonly string[] = [...MANAGERS, 'developer', 'support', 'finance'];

/** Only these may give roles, set a password or change the sign-in email of somebody else. */
export const isManager = (role: string) => MANAGERS.includes(role);

/** An account may be changed only by somebody above it: nobody changes the owner but the owner. */
export function canManageAccount(actorRole: string, targetRole: UserRole | string): boolean {
  if (actorRole === 'owner') return true;
  if (actorRole === 'platform_admin') return targetRole !== 'owner';
  return !TEAM.includes(targetRole);
}
