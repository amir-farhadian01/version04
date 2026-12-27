/** A package whose business may be booked, and the ways it can lose that. */
export const eligiblePackageRow = () => ({
  id: '11111111-1111-4111-8111-111111111111',
  providerId: '22222222-2222-4222-8222-222222222222',
  workspaceId: 'workspace-1',
  serviceCatalogId: '33333333-3333-4333-8333-333333333333',
  name: 'Synthetic package',
  finalPrice: 100,
  currency: 'CAD',
  maxDailyBookings: 5,
  slotDurationMinutes: 60,
  isActive: true,
  archivedAt: null as Date | null,
  workspace: { id: 'workspace-1', kycStatus: 'verified' },
  provider: { id: '22222222-2222-4222-8222-222222222222', isVerified: true, status: 'active' },
  serviceCatalog: { dynamicFieldsSchema: {} },
});
export type PackageRow = ReturnType<typeof eligiblePackageRow>;

export const lostBusinessEligibility: Array<[string, (row: PackageRow) => void]> = [
  ['the business verification is pending', (row) => { row.workspace.kycStatus = 'pending'; }],
  ['the business verification was rejected', (row) => { row.workspace.kycStatus = 'rejected'; }],
  ['the provider is not verified', (row) => { row.provider.isVerified = false; }],
  ['the provider account is suspended', (row) => { row.provider.status = 'suspended'; }],
];

/** Applies the plain equality conditions of a Prisma `where` to a fixture. */
export function matchesWhere(value: unknown, where: Record<string, unknown>): boolean {
  const record = value as Record<string, unknown>;
  return Object.entries(where).every(([key, expected]) =>
    expected !== null && typeof expected === 'object'
      ? matchesWhere(record[key], expected as Record<string, unknown>)
      : record[key] === expected);
}
