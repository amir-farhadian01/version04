import { Router, type Express, type Response } from 'express';
import { authenticate, type AuthRequest } from '../lib/auth.middleware.js';
import {
  advancePilotSupportCase,
  readPilotSupportCase,
  requestPilotSupportCase,
} from '../lib/pilotSupportStore.js';

const notFound = (res: Response) => res.status(404).json({ error: 'Support case not found' });

// Test-only candidate. Do not mount in production or enable by default.
export function mountPilotSupportRoutes(
  app: Express,
  env: Readonly<Record<string, string | undefined>> = process.env,
): void {
  if (env.NODE_ENV !== 'test' || env.PILOT_SUPPORT_ENABLED !== '1') return;
  const operatorId = env.PILOT_SUPPORT_ASSIGNED_OPERATOR_ID?.trim();
  if (!operatorId) return;

  const router = Router();
  router.use(authenticate);
  router.get('/:orderId', async (req: AuthRequest, res: Response) => {
    try {
      const view = await readPilotSupportCase(req.params.orderId, req.user!.userId);
      return view ? res.json(view) : notFound(res);
    } catch {
      return res.status(503).json({ error: 'Support status is unavailable' });
    }
  });
  router.post('/:orderId', async (req: AuthRequest, res: Response) => {
    try {
      const result = await requestPilotSupportCase(req.params.orderId, req.user!.userId, operatorId);
      switch (result.kind) {
        case 'created': return res.status(201).json(result.view);
        case 'existing': return res.json(result.view);
        case 'not_found': return notFound(res);
        case 'not_stalled': return res.status(409).json({ error: 'Support request is not available for this order state' });
        case 'unavailable': return res.status(503).json({ error: 'Support request is unavailable' });
      }
    } catch {
      return res.status(503).json({ error: 'Support request is unavailable' });
    }
  });
  router.put('/:orderId/status', async (req: AuthRequest, res: Response) => {
    if (req.user!.role !== 'support') return notFound(res);
    try {
      const nextStatus: unknown = req.body?.status;
      const result = await advancePilotSupportCase(req.params.orderId, req.user!.userId, nextStatus);
      if (result === 'not_found') return notFound(res);
      if (result === 'invalid_transition') return res.status(409).json({ error: 'Support status transition is unavailable' });
      return res.status(204).end();
    } catch {
      return res.status(503).json({ error: 'Support status is unavailable' });
    }
  });
  app.use('/api/pilot-support/cases', router);
}
