export type PilotSupportStatus = 'open' | 'in_review' | 'resolved';

type StatusActor = {
  readonly userId: string | null;
  readonly role: string | null;
};

type PilotSupportCase = {
  readonly requesterId: string;
  readonly assignedOperatorId: string | null;
  readonly status: unknown;
};

function hasIdentity(id: string | null): id is string {
  return typeof id === 'string' && id.length > 0 && id.trim() === id;
}

function isPilotSupportStatus(value: unknown): value is PilotSupportStatus {
  return value === 'open' || value === 'in_review' || value === 'resolved';
}

/** A requester may see only their own case's status, never the underlying case. */
export function projectPilotSupportStatus(
  actorUserId: string | null,
  supportCase: Pick<PilotSupportCase, 'requesterId' | 'status'>,
): { status: PilotSupportStatus } | null {
  if (
    !hasIdentity(actorUserId) ||
    actorUserId !== supportCase.requesterId ||
    !isPilotSupportStatus(supportCase.status)
  ) {
    return null;
  }

  return { status: supportCase.status };
}

/** Use server-derived actor and assignment. An unassigned case permits no writes. */
export function canTransitionPilotSupportStatus(
  actor: StatusActor,
  supportCase: Pick<PilotSupportCase, 'assignedOperatorId' | 'status'>,
  nextStatus: unknown,
): boolean {
  if (
    actor.role !== 'support' ||
    !hasIdentity(actor.userId) ||
    actor.userId !== supportCase.assignedOperatorId
  ) {
    return false;
  }

  return (
    (supportCase.status === 'open' && nextStatus === 'in_review') ||
    (supportCase.status === 'in_review' && nextStatus === 'resolved')
  );
}
