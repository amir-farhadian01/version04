import { Router, type Response } from 'express';
import type { z } from 'zod';
import { authenticate, type AuthRequest } from '../lib/auth.middleware.js';
import {
  addAppointment, addOwnCustomer, appointmentSchema, calendarRangeSchema, changeOwnCustomer, ownCustomerSchema, panelCalendar, panelCustomers,
  panelHome, panelPrices, PanelRefusedError, removeAppointment, removeOwnCustomer, type Viewer,
} from '../lib/businessPanel.js';
import { businessDetails, saveWeek, weekSchema } from '../lib/businessDetails.js';
import { assertWorkspaceCrmAccess, WorkspaceAccessError } from '../lib/workspaceAccess.js';

/** /api/workspace/:workspaceId/panel: for the owner and the business-side members only. */
const router = Router();

type Answer = (workspaceId: string, req: AuthRequest, viewer: Viewer) => Promise<unknown>;

class InputError extends Error {
  constructor(readonly fields: unknown) { super('VALIDATION_ERROR'); }
}

function read<T extends z.ZodTypeAny>(schema: T, input: unknown): z.output<T> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new InputError(parsed.error.flatten().fieldErrors);
  return parsed.data;
}

const answer = (work: Answer, status = 200) => async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const { role } = await assertWorkspaceCrmAccess(req.user!.userId, workspaceId);
    res.status(status).json({ data: (await work(workspaceId, req, { userId: req.user!.userId, manages: role === 'owner' || role === 'admin' })) ?? null });
  } catch (error) {
    if (error instanceof WorkspaceAccessError) return res.status(error.statusCode).json({ code: 'FORBIDDEN', message: 'This business is not yours.' });
    if (error instanceof InputError) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Check what you wrote.', fields: error.fields });
    if (error instanceof PanelRefusedError) return res.status(error.status).json({ code: error.code, message: { TIME_TAKEN: 'You are busy at that time.', TOO_MANY: 'The list is full.', NOT_FOUND: 'Not found.' }[error.code] });
    // The whole error can hold the details of a customer.
    console.error('[business panel] failed', error instanceof Error ? error.name : 'unknown', (error as { code?: string }).code ?? '');
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Something went wrong.' });
  }
};

const base = '/:workspaceId/panel';
router.get(base, authenticate, answer((workspaceId, _req, viewer) => panelHome(workspaceId, viewer)));
router.get(`${base}/prices`, authenticate, answer((workspaceId) => panelPrices(workspaceId)));

router.get(`${base}/details`, authenticate, answer((workspaceId) => businessDetails(workspaceId)));
router.put(`${base}/hours`, authenticate, answer((workspaceId, req, viewer) => {
  if (!viewer.manages) throw new WorkspaceAccessError(403, 'Only an owner or admin changes the opening hours');
  return saveWeek(workspaceId, read(weekSchema, req.body));
}));

router.get(`${base}/customers`, authenticate, answer((workspaceId, req, viewer) =>
  panelCustomers(workspaceId, typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '', viewer.manages)));
router.post(`${base}/customers`, authenticate, answer((workspaceId, req) => addOwnCustomer(workspaceId, read(ownCustomerSchema, req.body)), 201));
router.put(`${base}/customers/:id`, authenticate, answer((workspaceId, req) => changeOwnCustomer(workspaceId, req.params.id, read(ownCustomerSchema, req.body))));
router.delete(`${base}/customers/:id`, authenticate, answer((workspaceId, req, viewer) => {
  if (!viewer.manages) throw new WorkspaceAccessError(403, 'Only an owner or admin removes a customer');
  return removeOwnCustomer(workspaceId, req.params.id);
}));

router.get(`${base}/calendar`, authenticate, answer((workspaceId, req, viewer) => {
  const { from, to } = read(calendarRangeSchema, req.query);
  return panelCalendar(workspaceId, new Date(from), new Date(to), viewer);
}));
router.post(`${base}/appointments`, authenticate, answer((workspaceId, req) => addAppointment(workspaceId, req.user!.userId, read(appointmentSchema, req.body)), 201));
router.delete(`${base}/appointments/:id`, authenticate, answer((workspaceId, req, viewer) => removeAppointment(workspaceId, req.params.id, viewer)));

export default router;
