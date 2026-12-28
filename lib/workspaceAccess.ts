import { BookingMode, type Prisma } from '@prisma/client';
import prisma from './db.js';
import { pickedWorkspaceWhere } from './customerContact.js';

/** Customers of a workspace: who picked it. A match that waits for the customer does not count. */
export function workspaceCrmCustomerScope(workspaceId: string): Prisma.UserWhereInput {
  return { ordersAsCustomer: { some: pickedWorkspaceWhere(workspaceId) } };
}

export type WorkspaceMemberRole = 'owner' | 'admin' | 'member' | 'staff' | 'client';

const MEMBER_ROLES: ReadonlySet<string> = new Set(['owner', 'admin', 'member', 'staff', 'client']);

function normalizeMemberRole(r: string): WorkspaceMemberRole {
  if (MEMBER_ROLES.has(r)) return r as WorkspaceMemberRole;
  // Unrecognised roles get the least access rather than business-member rights.
  return 'client';
}

export class WorkspaceAccessError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public body?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'WorkspaceAccessError';
  }
}

/**
 * Throws 403 unless the user is the company owner or has a
 * CompanyUser membership in this workspace.
 */
export async function assertWorkspaceMember(
  userId: string,
  workspaceId: string,
): Promise<{ role: WorkspaceMemberRole }> {
  const company = await prisma.company.findUnique({ where: { id: workspaceId } });
  if (!company) {
    throw new WorkspaceAccessError(404, 'Workspace not found');
  }
  if (company.ownerId === userId) {
    return { role: 'owner' };
  }
  const membership = await prisma.companyUser.findUnique({
    where: { companyId_userId: { companyId: workspaceId, userId } },
  });
  if (!membership) {
    throw new WorkspaceAccessError(403, 'Forbidden: not a member of this workspace');
  }
  return { role: normalizeMemberRole(membership.role) };
}

const CRM_ROLES: ReadonlySet<WorkspaceMemberRole> = new Set(['owner', 'admin', 'staff', 'member']);

/**
 * CRM holds customer contact details, notes and invoices: only the owner and
 * business-side members may use it. A `client` membership is refused (owner
 * decision 2026-12-06).
 */
export async function assertWorkspaceCrmAccess(
  userId: string,
  workspaceId: string,
): Promise<{ role: WorkspaceMemberRole }> {
  const access = await assertWorkspaceMember(userId, workspaceId);
  if (!CRM_ROLES.has(access.role)) {
    throw new WorkspaceAccessError(403, 'Forbidden: CRM is not available for this workspace role');
  }
  return access;
}

/**
 * True for the business side of the workspace of an order. The chosen provider counts only
 * while they are part of it: somebody who left no longer acts for the business.
 */
export async function actsForBusinessOf(
  userId: string,
  order: { matchedProviderId: string | null; matchedWorkspaceId: string | null },
): Promise<boolean> {
  if (!order.matchedWorkspaceId) return order.matchedProviderId === userId;
  try {
    await assertWorkspaceCrmAccess(userId, order.matchedWorkspaceId);
    return true;
  } catch (error) {
    if (error instanceof WorkspaceAccessError) return false;
    throw error;
  }
}

/** True while the business still has this customer of its own, who then cannot be removed before the transaction ends. */
export async function holdOwnCustomer(tx: Prisma.TransactionClient, workspaceId: string, id: string): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM workspace_customers WHERE id = ${id} AND workspace_id = ${workspaceId} AND archived_at IS NULL FOR SHARE`;
  return rows.length > 0;
}

/**
 * An invoice may only name a customer who has ordered from this workspace, or one it added by hand, and an
 * order matched to it (and, when both are given, that customer's order).
 */
export async function assertInvoiceTargetsInWorkspace(
  workspaceId: string,
  customerId?: string | null,
  orderId?: string | null,
  workspaceCustomerId?: string | null,
): Promise<void> {
  if (workspaceCustomerId) {
    const own = await prisma.workspaceCustomer.findFirst({ where: { id: workspaceCustomerId, workspaceId, archivedAt: null }, select: { id: true } });
    if (!own) throw new WorkspaceAccessError(404, 'Customer not found in this workspace');
  }
  if (customerId) {
    const customer = await prisma.user.findFirst({
      where: { AND: [{ id: customerId }, workspaceCrmCustomerScope(workspaceId)] },
      select: { id: true },
    });
    if (!customer) throw new WorkspaceAccessError(404, 'Customer not found in this workspace');
  }
  if (orderId) {
    const order = await prisma.order.findFirst({
      where: { id: orderId, ...pickedWorkspaceWhere(workspaceId), ...(customerId ? { customerId } : {}) },
      select: { id: true },
    });
    if (!order) throw new WorkspaceAccessError(404, 'Order not found in this workspace');
  }
}

/**
 * Returns the list of workspaces (companies) the user can switch to:
 * the company they own + every CompanyUser membership.
 */
export async function listMyWorkspaces(userId: string): Promise<
  Array<{
    id: string;
    name: string;
    logoUrl: string | null;
    slug: string | null;
    role: string;
    isOwner: boolean;
  }>
> {
  const [owned, memberRows] = await Promise.all([
    prisma.company.findMany({ where: { ownerId: userId } }),
    prisma.companyUser.findMany({
      where: { userId },
      include: { company: true },
    }),
  ]);

  const byId = new Map<
    string,
    { id: string; name: string; logoUrl: string | null; slug: string | null; role: string; isOwner: boolean }
  >();

  for (const c of owned) {
    byId.set(c.id, {
      id: c.id,
      name: c.name,
      logoUrl: c.logoUrl,
      slug: c.slug,
      role: 'owner',
      isOwner: true,
    });
  }
  for (const row of memberRows) {
    const c = row.company;
    if (c.ownerId === userId) {
      if (!byId.has(c.id)) {
        byId.set(c.id, {
          id: c.id,
          name: c.name,
          logoUrl: c.logoUrl,
          slug: c.slug,
          role: 'owner',
          isOwner: true,
        });
      }
      continue;
    }
    if (byId.has(c.id)) {
      continue;
    }
    byId.set(c.id, {
      id: c.id,
      name: c.name,
      logoUrl: c.logoUrl,
      slug: c.slug,
      role: row.role,
      isOwner: false,
    });
  }

  return Array.from(byId.values());
}

/** Workspaces where the user is on the business side: not the ones where the user is a client. */
export async function listMyBusinessWorkspaces(userId: string) {
  return (await listMyWorkspaces(userId)).filter((workspace) => CRM_ROLES.has(normalizeMemberRole(workspace.role)));
}

const LOCKED_MODES = new Set<string>(['booking', 'direct_booking', 'hybrid', 'quote_first', 'walk_in']);

/**
 * When catalog.lockedBookingMode is set, package bookingMode must be
 * `inherit_from_catalog` or match the lock.
 */
export function assertBookingModeAllowedForCatalog(
  lockedBookingMode: string | null | undefined,
  bookingMode: BookingMode,
): void {
  if (lockedBookingMode == null || lockedBookingMode === '') {
    return;
  }
  if (!LOCKED_MODES.has(lockedBookingMode)) {
    return;
  }
  if (bookingMode === BookingMode.inherit_from_catalog) {
    return;
  }
  if (bookingMode === BookingMode.booking && lockedBookingMode === 'booking') {
    return;
  }
  if (bookingMode === BookingMode.direct_booking && lockedBookingMode === 'direct_booking') {
    return;
  }
  if (bookingMode === BookingMode.hybrid && lockedBookingMode === 'hybrid') {
    return;
  }
  if (bookingMode === BookingMode.quote_first && lockedBookingMode === 'quote_first') {
    return;
  }
  if (bookingMode === BookingMode.walk_in && lockedBookingMode === 'walk_in') {
    return;
  }
  throw new WorkspaceAccessError(400, 'bookingMode conflicts with service catalog lockedBookingMode', {
    error: 'bookingMode not allowed for this catalog',
    lockedBookingMode,
    bookingMode,
  });
}
