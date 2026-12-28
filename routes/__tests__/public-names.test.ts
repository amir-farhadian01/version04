import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  packageStaffAssignment: { findMany: vi.fn() },
  user: { findUnique: vi.fn() },
  orderReview: { findMany: vi.fn() },
}));
vi.mock('../../lib/db.js', () => ({ default: db }));

import providers from '../providers.js';
import serviceCatalog from '../serviceCatalog.js';

const app = express().use('/providers', providers).use('/catalog', serviceCatalog);

describe('what a stranger may read about people', () => {
  it('gives only the first name of the staff of a service', async () => {
    db.packageStaffAssignment.findMany.mockResolvedValue([
      { isPrimary: true, createdAt: new Date(), staff: { id: 's1', displayName: 'Jane Staff', firstName: null, lastName: 'Staff', avatarUrl: null, bio: null } },
    ]);
    const res = await request(app).get('/catalog/packages/p1/staff');
    expect(res.status).toBe(200);
    expect(res.body.staff[0]).toMatchObject({ displayName: 'Jane', firstName: 'Jane', lastName: null });
  });

  it('does not show what businesses wrote about a customer', async () => {
    const res = await request(app).get('/providers/customer/c1/reviews');
    expect(res.status).toBe(401);
    expect(db.orderReview.findMany).not.toHaveBeenCalled();
  });
});
