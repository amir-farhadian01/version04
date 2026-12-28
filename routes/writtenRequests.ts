import { Router, type Response } from 'express';
import { authenticate, type AuthRequest } from '../lib/auth.middleware.js';
import { placeSearchLimiter } from '../lib/placeSearch.js';
import { RequestRefusedError, saveWrittenRequest, writtenRequestSchema } from '../lib/writtenRequests.js';

const router = Router();

/** POST /api/written-requests: a job in the customer's own words. */
router.post('/', authenticate, placeSearchLimiter, async (req: AuthRequest, res: Response) => {
  const body = writtenRequestSchema.safeParse(req.body);
  if (!body.success) {
    return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Check the request.', fields: body.error.flatten().fieldErrors });
  }
  try {
    res.status(201).json({ data: await saveWrittenRequest(req.user!.userId, body.data) });
  } catch (err) {
    if (err instanceof RequestRefusedError) return res.status(409).json({ code: err.code, message: 'Too many requests are still open.' });
    console.error('[written request] failed', err);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'The request was not saved.' });
  }
});

export default router;
