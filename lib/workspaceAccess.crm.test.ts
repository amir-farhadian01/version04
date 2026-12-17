import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ companyFind: vi.fn(), memberFind: vi.fn() }));
vi.mock('./db.js', () => ({
  default: { company: { findUnique: mocks.companyFind }, companyUser: { findUnique: mocks.memberFind } },
}));

import { assertWorkspaceCrmAccess } from './workspaceAccess.js';

describe('assertWorkspaceCrmAccess', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.companyFind.mockResolvedValue({ id: 'w1', ownerId: 'owner-1' });
  });

  it('allows the workspace owner', async () => {
    await expect(assertWorkspaceCrmAccess('owner-1', 'w1')).resolves.toEqual({ role: 'owner' });
  });

  it.each(['admin', 'staff', 'member'])('allows a %s member', async (role) => {
    mocks.memberFind.mockResolvedValue({ role });
    await expect(assertWorkspaceCrmAccess('u1', 'w1')).resolves.toEqual({ role });
  });

  it('refuses a client member', async () => {
    mocks.memberFind.mockResolvedValue({ role: 'client' });
    await expect(assertWorkspaceCrmAccess('u1', 'w1')).rejects.toMatchObject({ statusCode: 403 });
  });

  it.each(['Client', 'customer', 'viewer'])('treats unknown role %j as a client and refuses it', async (role) => {
    mocks.memberFind.mockResolvedValue({ role });
    await expect(assertWorkspaceCrmAccess('u1', 'w1')).rejects.toMatchObject({ statusCode: 403 });
  });

  it('refuses a non-member and an unknown workspace', async () => {
    mocks.memberFind.mockResolvedValue(null);
    await expect(assertWorkspaceCrmAccess('u1', 'w1')).rejects.toMatchObject({ statusCode: 403 });
    mocks.companyFind.mockResolvedValue(null);
    await expect(assertWorkspaceCrmAccess('u1', 'w2')).rejects.toMatchObject({ statusCode: 404 });
  });
});
