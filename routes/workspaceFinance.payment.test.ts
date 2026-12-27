import express, { type NextFunction, type Request, type Response } from 'express';
import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';

const company = vi.hoisted(() => ({ count: vi.fn(), update: vi.fn() }));
vi.mock('../lib/db.js', () => ({ default: { company } }));
vi.mock('../lib/auth.middleware.js', () => ({
  authenticate: (req: Request & { user?: unknown }, _res: Response, next: NextFunction) => {
    req.user = { userId: 'me', role: 'customer' };
    next();
  },
}));
vi.mock('../lib/workspaceAccess.js', () => ({ assertWorkspaceCrmAccess: vi.fn(), WorkspaceAccessError: class extends Error {} }));

import financeRouter from './workspaceFinance.js';

const app = express();
app.use(express.json());
app.use('/api/workspace', financeRouter);
const save = () => request(app).put('/api/workspace/ws-1/finance/settings/payment')
  .send({ interacEmail: 'pay@example.test', stripeAccountId: 'acct_other' });

beforeEach(() => vi.resetAllMocks());

it('lets only the owner choose where the money goes', async () => {
  company.count.mockResolvedValue(0);
  expect((await save().expect(403)).body.code).toBe('OWNER_ONLY');
  expect(company.update).not.toHaveBeenCalled();
  company.count.mockResolvedValue(1);
  await save().expect(200);
  expect(company.count).toHaveBeenCalledWith({ where: { id: 'ws-1', ownerId: 'me' } });
  // The Stripe account comes from the Stripe connection only.
  expect(company.update.mock.calls[0][0].data).toEqual({ interacEmail: 'pay@example.test' });
});
