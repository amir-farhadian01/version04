import { Router, type Response } from 'express';
import { z } from 'zod';
import { authenticate, requireRole, type AuthRequest } from '../lib/auth.middleware.js';
import { OrderNotOpenError } from '../lib/openOrder.js';
import { businessesFor, connectRequest, RequestRefusedError, waitingRequests } from '../lib/writtenRequests.js';

const router = Router();
// Addresses and phone numbers: only for those who connect the requests.
router.use(authenticate, requireRole('owner', 'platform_admin'));

const REFUSED = {
  NOT_WAITING: 'This request no longer waits for a business. Reload the list.',
  BUSINESS_NOT_AVAILABLE: 'This business cannot be booked for this request.',
  TIME_PASSED: 'The time the customer chose has passed. Ask the customer to write a new request.',
  TOO_MANY_OPEN: 'Too many requests are open.',
} as const;

function fail(res: Response, err: unknown) {
  if (err instanceof RequestRefusedError) return res.status(409).json({ code: err.code, message: REFUSED[err.code] });
  if (err instanceof OrderNotOpenError) return res.status(409).json({ code: 'NOT_WAITING', message: REFUSED.NOT_WAITING });
  console.error('[written request] admin', err instanceof Error ? err.name : 'unknown', (err as { code?: string }).code ?? '');
  return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal error' });
}

router.get('/', async (_req: AuthRequest, res: Response) => {
  try { res.json({ data: await waitingRequests() }); } catch (err) { fail(res, err); }
});

router.get('/:id/businesses', async (req: AuthRequest, res: Response) => {
  const q = z.string().max(100).catch('').parse(req.query.q);
  try { res.json({ data: await businessesFor(req.params.id, q) }); } catch (err) { fail(res, err); }
});

router.post('/:id/connect', async (req: AuthRequest, res: Response) => {
  const body = z.object({
    packageId: z.string().min(1).max(64),
    text: z.string().trim().min(3).max(1000),
    area: z.string().trim().max(100),
  }).safeParse(req.body);
  if (!body.success) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a package and write what the business may read.' });
  try {
    await connectRequest(req.params.id, body.data.packageId, req.user!.userId, { text: body.data.text, area: body.data.area });
    res.json({ data: { id: req.params.id } });
  } catch (err) { fail(res, err); }
});

export default router;
