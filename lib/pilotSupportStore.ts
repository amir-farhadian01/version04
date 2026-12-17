import prisma from './db.js';
import {
  canTransitionPilotSupportStatus,
  projectPilotSupportStatus,
} from './pilotSupportPolicy.js';

type CaseRow = {
  requesterId: string;
  assignedOperatorId: string | null;
  status: string;
};

type CaseView = NonNullable<ReturnType<typeof projectPilotSupportStatus>>;

type IntakeResult =
  | { kind: 'created' | 'existing'; view: CaseView }
  | { kind: 'not_found' | 'not_stalled' | 'unavailable' };

type UpdateResult = 'updated' | 'not_found' | 'invalid_transition';

export async function readPilotSupportCase(orderId: string, requesterId: string) {
  const [row] = await prisma.$queryRaw<CaseRow[]>`
    SELECT o."customerId" AS "requesterId", c."status"::text AS "status"
    FROM "pilot_support_cases" c
    JOIN "Order" o ON o."id" = c."order_id"
    WHERE o."id" = ${orderId} AND o."customerId" = ${requesterId}
  `;
  return row ? projectPilotSupportStatus(requesterId, row) : null;
}

export async function requestPilotSupportCase(
  orderId: string,
  requesterId: string,
  operatorId: string,
): Promise<IntakeResult> {
  return prisma.$transaction(async (tx) => {
    const [order] = await tx.$queryRaw<{
      requesterId: string;
      canOpen: boolean;
    }[]>`
      SELECT o."customerId" AS "requesterId",
        (o."autoMatchExhausted" AND o."status" IN ('matching', 'submitted')
          AND o."matchedProviderId" IS NULL AND o."matchedWorkspaceId" IS NULL
          AND o."matchedPackageId" IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM "OfferMatchAttempt" a WHERE a."offerId" = o."id"
              AND (a."status" = 'accepted' OR
                (a."status" = 'invited' AND (a."expiresAt" IS NULL OR a."expiresAt" > now())))
          )) AS "canOpen"
      FROM "Order" o
      WHERE o."id" = ${orderId} AND o."customerId" = ${requesterId}
      FOR UPDATE OF o
    `;
    if (!order) return { kind: 'not_found' };
    const [existing] = await tx.$queryRaw<{ status: string }[]>`
      SELECT "status"::text AS "status"
      FROM "pilot_support_cases" WHERE "order_id" = ${orderId}
    `;
    // A repeat request can read the original status but never creates a second
    // case or reopens a resolved one in this candidate.
    if (existing) {
      const view = projectPilotSupportStatus(requesterId, { ...order, ...existing });
      return view ? { kind: 'existing', view } : { kind: 'unavailable' };
    }
    if (!order.canOpen) return { kind: 'not_stalled' };
    const [operator] = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "User"
      WHERE "id" = ${operatorId} AND "role" = 'support' AND "status" = 'active'
      FOR UPDATE
    `;
    if (!operator) return { kind: 'unavailable' };
    await tx.$executeRaw`
      INSERT INTO "pilot_support_cases" ("order_id", "assigned_operator_id")
      VALUES (${orderId}, ${operator.id})
    `;
    await tx.auditLog.create({
      data: {
        actorId: requesterId,
        action: 'PILOT_SUPPORT_CASE_OPENED',
        resourceType: 'pilot_support_case',
        resourceId: orderId,
      },
    });
    return { kind: 'created', view: { status: 'open' } };
  });
}

export async function advancePilotSupportCase(
  orderId: string,
  actorId: string,
  nextStatus: unknown,
): Promise<UpdateResult> {
  if (nextStatus !== 'in_review' && nextStatus !== 'resolved') return 'invalid_transition';
  return prisma.$transaction(async (tx) => {
    const [row] = await tx.$queryRaw<(Pick<CaseRow, 'status' | 'assignedOperatorId'> & {
      role: string;
    })[]>`
      SELECT c."status"::text AS "status", c."assigned_operator_id" AS "assignedOperatorId", u."role"
      FROM "pilot_support_cases" c
      JOIN "User" u ON u."id" = c."assigned_operator_id"
      WHERE c."order_id" = ${orderId} AND u."id" = ${actorId}
        AND u."role" = 'support' AND u."status" = 'active'
      FOR UPDATE OF c, u
    `;
    if (!row) return 'not_found';
    if (!canTransitionPilotSupportStatus({ userId: actorId, role: row.role }, row, nextStatus)) {
      return 'invalid_transition';
    }
    const updated = await tx.$executeRaw`
      UPDATE "pilot_support_cases"
      SET "status" = ${nextStatus}::"PilotSupportStatus"
      WHERE "order_id" = ${orderId} AND "assigned_operator_id" = ${actorId}
        AND "status" = ${row.status}::"PilotSupportStatus"
    `;
    if (updated !== 1) return 'invalid_transition';
    await tx.auditLog.create({
      data: {
        actorId,
        action: 'PILOT_SUPPORT_STATUS_CHANGED',
        resourceType: 'pilot_support_case',
        resourceId: orderId,
        metadata: { previous: row.status, next: nextStatus },
      },
    });
    return 'updated';
  });
}
