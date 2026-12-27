import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Prisma } from '@prisma/client';
const db = vi.hoisted(() => ({
  order: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  providerServicePackage: { findMany: vi.fn() },
  offerMatchAttempt: { findFirst: vi.fn(), findMany: vi.fn(), groupBy: vi.fn() },
  service: { groupBy: vi.fn(), aggregate: vi.fn() },
}));
vi.mock('../db.js', () => ({ default: db }));
vi.mock('../bus.js', () => ({ publish: vi.fn() }));
import { autoMatchOffer } from './orchestrator.js';
import { roundRobinInviteOffer } from './roundRobin.js';
import { findEligiblePackagesForOffer, findEligibleNegotiationPackagesForOffer, parseWorkspaceLatLng, scoreProviderPackageForOrder, type EligiblePackageRow } from './eligibility.js';
const order = { serviceCatalogId: 'catalog', serviceCatalog: {}, locationLat: 0, locationLng: 0 };
const row = (location: Prisma.JsonValue, mode = 'direct_booking') => ({
  id: 'package', providerId: 'provider', finalPrice: 100,
  bookingMode: mode, workspace: { kycStatus: 'verified', location },
  provider: { id: 'provider', isVerified: true, status: 'active' }, serviceCatalog: { lockedBookingMode: null },
}) as unknown as EligiblePackageRow;
beforeEach(() => {
  vi.resetAllMocks();
  db.order.findUnique.mockResolvedValue(order);
  db.offerMatchAttempt.findFirst.mockResolvedValue(null);
  db.offerMatchAttempt.findMany.mockResolvedValue([]);
  db.offerMatchAttempt.groupBy.mockResolvedValue([]);
  db.service.groupBy.mockResolvedValue([]);
  db.service.aggregate.mockResolvedValue({ _avg: { rating: 0 } });
});
const invalid: Prisma.JsonValue[] = [null, {}, [], { lat: 0 }, { lng: 0 }, { lat: 91, lng: 0 }, { lat: -91, lng: 0 }, { lat: 0, lng: 181 }, { lat: 0, lng: -181 }, { lat: '0junk', lng: '0' }, { lat: '', lng: 0 }, { lat: ' ', lng: 0 }, { lat: true, lng: 0 }, { lat: Infinity, lng: 0 }, { lat: 0, lng: NaN }];
describe('workspace coordinates required for local matching', () => {
  it.each(invalid.map(location => [location]))('rejects invalid coordinates %j in parsing, both lists and direct scoring', async (location) => {
    expect(parseWorkspaceLatLng(location)).toBeNull();
    db.providerServicePackage.findMany.mockResolvedValue([row(location)]);
    expect(await findEligiblePackagesForOffer('order')).toEqual([]);
    db.providerServicePackage.findMany.mockResolvedValue([row(location, 'quote_first')]);
    expect(await findEligibleNegotiationPackagesForOffer('order')).toEqual([]);
    await expect(scoreProviderPackageForOrder(order, row(location))).rejects.toThrow('Workspace coordinates are required for local matching');
  });
  it.each([{ lat: 0, lng: 0 }, { latitude: '0.0', longitude: '0' }, { lat: ' 0 ', lng: '0.0' }])('preserves valid zero/numeric strings %j and score', async (location) => {
    db.providerServicePackage.findMany.mockResolvedValue([row(location)]);
    expect(await findEligiblePackagesForOffer('order')).toMatchObject([{ distanceKm: 0, score: -7 }]);
    expect(await scoreProviderPackageForOrder(order, row(location))).toMatchObject({ distanceKm: 0, score: -7 });
  });
  it('preserves the 50km list radius and direct override distance scoring', async () => {
    db.providerServicePackage.findMany.mockResolvedValue([row({ lat: 1, lng: 0 })]);
    expect(await findEligiblePackagesForOffer('order')).toEqual([]);
    const scored = await scoreProviderPackageForOrder(order, row({ lat: 1, lng: 0 }));
    expect(scored.distanceKm).toBeCloseTo(111.1949, 3);
  });
  it('preserves missing order coordinates for valid workspaces but still rejects missing workspace coordinates', async () => {
    const withoutOrderCoords = { ...order, locationLat: null, locationLng: null };
    db.order.findUnique.mockResolvedValue(withoutOrderCoords);
    db.providerServicePackage.findMany.mockResolvedValue([row({ lat: 0, lng: 0 }), row(null)]);
    expect(await findEligiblePackagesForOffer('order')).toMatchObject([{ distanceKm: null, score: -7 }]);
    expect(await scoreProviderPackageForOrder(withoutOrderCoords, row({ lat: 0, lng: 0 }))).toMatchObject({ distanceKm: null, score: -7 });
  });
  it('accepts geographic boundaries in the parser', () => {
    expect(parseWorkspaceLatLng({ lat: -90, lng: 180 })).toEqual({ lat: -90, lng: 180 });
    expect(parseWorkspaceLatLng({ lat: 90, lng: -180 })).toEqual({ lat: 90, lng: -180 });
  });
});

describe('submit-only matching error propagation', () => {
  const strict = { propagateErrors: true };
  const failure = new Error('Synthetic eligibility query failure');

  it('distinguishes a successful empty lookup from a failed lookup without changing legacy callers', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      db.providerServicePackage.findMany.mockResolvedValueOnce([]);
      await expect(findEligiblePackagesForOffer('order', [], strict)).resolves.toEqual([]);
      db.providerServicePackage.findMany.mockRejectedValueOnce(failure);
      await expect(findEligiblePackagesForOffer('order', [], strict)).rejects.toBe(failure);
      db.providerServicePackage.findMany.mockRejectedValueOnce(failure);
      await expect(findEligiblePackagesForOffer('order')).resolves.toEqual([]);
    } finally { log.mockRestore(); }
  });

  it('does not mark the order exhausted when either submit matcher cannot search', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      db.providerServicePackage.findMany.mockRejectedValueOnce(failure);
      await expect(autoMatchOffer('order', strict)).rejects.toBe(failure);
      db.providerServicePackage.findMany.mockRejectedValueOnce(failure);
      await expect(roundRobinInviteOffer('order', strict)).rejects.toBe(failure);
      expect(db.order.update).not.toHaveBeenCalled();
      expect(db.order.updateMany).not.toHaveBeenCalled();
    } finally { log.mockRestore(); }
  });

  it('still records matching exhaustion when the negotiation search actually returns no packages', async () => {
    db.providerServicePackage.findMany.mockResolvedValue([]);
    await expect(roundRobinInviteOffer('order', strict)).resolves.toEqual({ invitedCount: 0, attemptIds: [] });
    expect(db.order.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ autoMatchExhausted: true }),
    }));
  });
});
