import { Router, type Response } from 'express';
import { z } from 'zod';
import { authenticate, requireRole, type AuthRequest } from '../lib/auth.middleware.js';
import { adminPicks, draftPick, PICK_TYPES, PickError, publishPick, removePick } from '../lib/today/picks.js';

const router = Router();
router.use(authenticate, requireRole('owner', 'platform_admin'));

const REFUSED = {
  NOTHING_FOUND: 'No events for this post right now.',
  NOT_A_DRAFT: 'This draft is gone. Reload the list.',
  WRONG_CHOICE: 'Choose 2 to 5 events that are not over.',
} as const;

function fail(res: Response, err: unknown) {
  if (err instanceof PickError) return res.status(409).json({ code: err.code, message: REFUSED[err.code] });
  console.error('[explore post] admin', err);
  return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal error' });
}

router.get('/', async (_req: AuthRequest, res: Response) => {
  try { res.json({ data: await adminPicks() }); } catch (err) { fail(res, err); }
});

router.post('/', async (req: AuthRequest, res: Response) => {
  const body = z.object({ type: z.enum(PICK_TYPES) }).safeParse(req.body);
  if (!body.success) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a kind of post.' });
  try { res.status(201).json({ data: await draftPick(body.data.type) }); } catch (err) { fail(res, err); }
});

router.post('/:id/publish', async (req: AuthRequest, res: Response) => {
  const body = z.object({ eventIds: z.array(z.string().max(500)).max(10) }).safeParse(req.body);
  if (!body.success) return res.status(400).json({ code: 'VALIDATION_ERROR', message: REFUSED.WRONG_CHOICE });
  try {
    await publishPick(req.params.id, body.data.eventIds, req.user!.userId);
    res.json({ data: { id: req.params.id } });
  } catch (err) { fail(res, err); }
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    if (!(await removePick(req.params.id, req.user!.userId))) return res.status(404).json({ code: 'NOT_FOUND', message: 'Post not found' });
    res.json({ data: { id: req.params.id } });
  } catch (err) { fail(res, err); }
});

export default router;
