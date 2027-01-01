import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock prisma
vi.mock('./db.js', () => ({
  default: {
    businessHours: {
      findUnique: vi.fn(),
    },
  },
}));

import prisma from './db.js';
import { isWorkspaceOpenForWalkIn } from './businessHours.js';

const mockBusinessHours = prisma.businessHours as unknown as {
  findUnique: ReturnType<typeof vi.fn>;
};

describe('isWorkspaceOpenForWalkIn', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Monday 10:00 in Toronto (summer time, 14:00 UTC)
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-25T14:00:00.000Z')); // Monday
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns false when no business hours configured for this day', async () => {
    mockBusinessHours.findUnique.mockResolvedValue(null);

    const result = await isWorkspaceOpenForWalkIn('workspace-1');
    expect(result.isOpen).toBe(false);
    expect(result.reason).toContain('not configured for this day');
  });

  it('returns false when business is closed on this day', async () => {
    mockBusinessHours.findUnique.mockResolvedValue({
      id: 'bh-1',
      workspaceId: 'workspace-1',
      dayOfWeek: 1, // Monday
      openTime: '09:00',
      closeTime: '17:00',
      isOpen: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await isWorkspaceOpenForWalkIn('workspace-1');
    expect(result.isOpen).toBe(false);
    expect(result.reason).toContain('closed on this day');
  });

  it('returns false when current time is before openTime', async () => {
    // System time is Monday 10:00, openTime is 11:00
    mockBusinessHours.findUnique.mockResolvedValue({
      id: 'bh-1',
      workspaceId: 'workspace-1',
      dayOfWeek: 1,
      openTime: '11:00',
      closeTime: '17:00',
      isOpen: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await isWorkspaceOpenForWalkIn('workspace-1');
    expect(result.isOpen).toBe(false);
    expect(result.reason).toContain('Outside business hours');
    expect(result.reason).toContain('11:00 - 17:00');
  });

  it('returns false when current time is after closeTime', async () => {
    // System time is Monday 10:00, closeTime is 09:00
    mockBusinessHours.findUnique.mockResolvedValue({
      id: 'bh-1',
      workspaceId: 'workspace-1',
      dayOfWeek: 1,
      openTime: '05:00',
      closeTime: '09:00',
      isOpen: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await isWorkspaceOpenForWalkIn('workspace-1');
    expect(result.isOpen).toBe(false);
    expect(result.reason).toContain('Outside business hours');
  });

  it('returns true when current time is within open hours', async () => {
    mockBusinessHours.findUnique.mockResolvedValue({
      id: 'bh-1',
      workspaceId: 'workspace-1',
      dayOfWeek: 1,
      openTime: '09:00',
      closeTime: '17:00',
      isOpen: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await isWorkspaceOpenForWalkIn('workspace-1');
    expect(result.isOpen).toBe(true);
    expect(result.reason).toBeUndefined();
  });

  it('returns true when current time equals openTime exactly', async () => {
    vi.setSystemTime(new Date('2026-05-25T13:00:00.000Z'));
    mockBusinessHours.findUnique.mockResolvedValue({
      id: 'bh-1',
      workspaceId: 'workspace-1',
      dayOfWeek: 1,
      openTime: '09:00',
      closeTime: '17:00',
      isOpen: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await isWorkspaceOpenForWalkIn('workspace-1');
    expect(result.isOpen).toBe(true);
  });

  it('takes the day from the Toronto clock, also when UTC is already on the next day', async () => {
    // Friday 20:30 in Toronto, Saturday 01:30 in UTC.
    vi.setSystemTime(new Date('2027-01-02T01:30:00Z'));
    mockBusinessHours.findUnique.mockResolvedValue({ isOpen: true, openTime: '09:00', closeTime: '21:00' });
    expect((await isWorkspaceOpenForWalkIn('workspace-1')).isOpen).toBe(true);
    expect(mockBusinessHours.findUnique).toHaveBeenCalledWith({ where: { workspaceId_dayOfWeek: { workspaceId: 'workspace-1', dayOfWeek: 5 } } });
  });

  it('stays open past midnight when the day closes before it opens', async () => {
    // Only Saturday evening runs into the night; Sunday is closed.
    mockBusinessHours.findUnique.mockImplementation(async ({ where }) => (where.workspaceId_dayOfWeek.dayOfWeek === 6
      ? { isOpen: true, openTime: '18:00', closeTime: '02:00' }
      : { isOpen: false, openTime: '09:00', closeTime: '17:00' }));
    // Sunday 01:00 and 03:00, Saturday 20:00, and Saturday 01:00, in Toronto
    for (const [at, open] of [['2026-05-31T05:00:00.000Z', true], ['2026-05-31T07:00:00.000Z', false], ['2026-05-31T00:00:00.000Z', true], ['2026-05-30T05:00:00.000Z', false]] as const) {
      vi.setSystemTime(new Date(at));
      expect((await isWorkspaceOpenForWalkIn('w')).isOpen).toBe(open);
    }
  });
});
