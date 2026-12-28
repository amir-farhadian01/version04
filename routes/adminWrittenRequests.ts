import { Router, type Response } from 'express';
import { z } from 'zod';
import { authenticate, isAdmin, requireRole, type AuthRequest } from '../lib/auth.middleware.js';
import { OrderNotOpenError } from '../lib/openOrder.js';
import { businessesFor, connectRequest, RequestRefusedError, waitingRequests } from '../lib/writtenRequests.js';

const router = Router();
router.use(authenticate, isAdmin);

const REFUSED = {
  NOT_WAITING: 'This request no longer waits for a business. Reload the list.',
  BUSINESS_NOT_AVAILABLE: 'This business cannot be booked for this request.',
  TOO_MANY_OPEN: 'Too many requests are open.',
} as const;

function fail(res: Response, err: unknown) {
  if (err instanceof RequestRefusedError) return res.status(409).json({ code: err.code, message: REFUSED[err.code] });
  if (err instanceof OrderNotOpenError) return res.status(409).json({ code: 'NOT_WAITING', message: REFUSED.NOT_WAITING });
  console.error('[written request] admin', err);
  return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal error' });
}

router.get('/', async (_req: AuthRequest, res: Response) => {
  try { res.json({ data: await waitingRequests() }); } catch (err) { fail(res, err); }
});

router.get('/:id/businesses', async (req: AuthRequest, res: Response) => {
  const q = z.string().max(100).catch('').parse(req.query.q);
  try { res.json({ data: await businessesFor(req.params.id, q) }); } catch (err) { fail(res, err); }
});

router.post('/:id/connect', requireRole('owner', 'platform_admin'), async (req: AuthRequest, res: Response) => {
  const body = z.object({ packageId: z.string().min(1).max(64) }).safeParse(req.body);
  if (!body.success) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a package.' });
  try {
    await connectRequest(req.params.id, body.data.packageId, req.user!.userId);
    res.json({ data: { id: req.params.id } });
  } catch (err) { fail(res, err); }
});

export default router;
