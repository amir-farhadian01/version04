import { describe, expect, it } from 'vitest';

import {
  canTransitionPilotSupportStatus,
  projectPilotSupportStatus,
} from './pilotSupportPolicy.js';

const supportCase = {
  id: 'synthetic-case',
  orderId: 'synthetic-order',
  requesterId: 'synthetic-requester',
  assignedOperatorId: 'synthetic-operator',
  status: 'open',
  notes: 'Synthetic internal note',
};
const assignedOperator = { userId: 'synthetic-operator', role: 'support' };

describe('pilot support status projection', () => {
  it('returns only status to the requester, even when passed a full case', () => {
    expect(projectPilotSupportStatus('synthetic-requester', supportCase)).toStrictEqual({
      status: 'open',
    });
  });

  it.each(['synthetic-other', 'synthetic-operator', null, '', ' '])(
    'returns no case projection for another or missing requester (%s)',
    (userId) => {
      expect(projectPilotSupportStatus(userId, supportCase)).toBeNull();
    },
  );

  it('declines invalid stored status and invalid requester identity', () => {
    expect(
      projectPilotSupportStatus('synthetic-requester', { ...supportCase, status: 'pending' }),
    ).toBeNull();
    expect(projectPilotSupportStatus('', { ...supportCase, requesterId: '' })).toBeNull();
  });
});

describe('pilot support status transitions', () => {
  it('permits only the two forward steps for the assigned support operator', () => {
    expect(canTransitionPilotSupportStatus(assignedOperator, supportCase, 'in_review')).toBe(true);
    expect(
      canTransitionPilotSupportStatus(assignedOperator, { ...supportCase, status: 'in_review' }, 'resolved'),
    ).toBe(true);
  });

  it.each([
    ['open', 'open'],
    ['open', 'resolved'],
    ['in_review', 'open'],
    ['resolved', 'in_review'],
    ['resolved', 'open'],
    ['pending', 'in_review'],
    ['in_review', null],
  ])('declines unsupported transition %s → %s', (status, nextStatus) => {
    expect(canTransitionPilotSupportStatus(assignedOperator, { ...supportCase, status }, nextStatus)).toBe(false);
  });

  it.each(['customer', 'owner', 'platform_admin', 'finance', 'provider', null])(
    'requires the existing support role even for the assigned ID (%s)',
    (role) => {
      expect(canTransitionPilotSupportStatus({ ...assignedOperator, role }, supportCase, 'in_review')).toBe(false);
    },
  );

  it('declines unassigned, different, and invalid operator identities', () => {
    const differentSupport = { userId: 'synthetic-backup', role: 'support' };
    expect(canTransitionPilotSupportStatus(differentSupport, supportCase, 'in_review')).toBe(false);
    expect(
      canTransitionPilotSupportStatus(assignedOperator, { ...supportCase, assignedOperatorId: null }, 'in_review'),
    ).toBe(false);
    expect(
      canTransitionPilotSupportStatus({ ...assignedOperator, userId: '' }, { ...supportCase, assignedOperatorId: '' }, 'in_review'),
    ).toBe(false);
  });

  it('evaluates explicit assignment supplied by future storage instead of granting backup access', () => {
    const backup = { userId: 'synthetic-backup', role: 'support' };
    const reassigned = { ...supportCase, assignedOperatorId: backup.userId };
    expect(canTransitionPilotSupportStatus(backup, reassigned, 'in_review')).toBe(true);
    expect(canTransitionPilotSupportStatus(assignedOperator, reassigned, 'in_review')).toBe(false);
  });
});
