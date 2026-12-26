import express, { type NextFunction, type Request, type Response } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EmailMessage } from '../lib/emailSender.js';

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), updateMany: vi.fn(), update: vi.fn(),
  sendEmail: vi.fn(), assertCrm: vi.fn(),
}));

vi.mock('../lib/db.js', () => ({ default: { invoice: {
  findUnique: mocks.findUnique, findUniqueOrThrow: mocks.findUniqueOrThrow,
  updateMany: mocks.updateMany, update: mocks.update,
} } }));
vi.mock('../lib/emailSender.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/emailSender.js')>()), sendEmail: mocks.sendEmail,
}));
vi.mock('../lib/auth.middleware.js', () => ({
  authenticate: (req: Request & { user?: unknown }, _res: Response, next: NextFunction) => {
    req.user = { userId: 'staff-1' };
    next();
  },
}));
vi.mock('../lib/workspaceAccess.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/workspaceAccess.js')>()), assertWorkspaceCrmAccess: mocks.assertCrm,
}));
vi.mock('../lib/bus.js', () => ({ publish: vi.fn() }));
vi.mock('../lib/matching/orchestrator.js', () => ({ autoMatchOffer: vi.fn() }));
vi.mock('../lib/matching/roundRobin.js', () => ({ expireStaleAttempts: vi.fn(), replaceAttempt: vi.fn() }));

import { EmailError } from '../lib/emailSender.js';
import { WorkspaceAccessError } from '../lib/workspaceAccess.js';
import invoiceRoutes from './invoices.js';
import workspacesRoutes from './workspaces.js';

const invoice = {
  id: 'inv-1234567890', workspaceId: 'ws-1', customerId: 'cust-1', orderId: null, status: 'DRAFT',
  lineItems: [{ description: 'Deep cleaning', quantity: 2, unitPrice: 7500 }],
  subtotal: 15000, tax: 1950, total: 16950, dueDate: new Date('2027-01-15T00:00:00Z'), sentAt: null, paidAt: null,
  pdfUrl: null, notes: 'Side door', createdAt: new Date('2026-12-26T00:00:00Z'), updatedAt: new Date('2026-12-26T00:00:00Z'),
  archivedAt: null,
  customer: { id: 'cust-1', displayName: 'Sara', email: 'sara@example.test', avatarUrl: null, address: null },
  workspace: { name: 'Clean Co', address: null, phone: null },
};

const app = express()
  .use(express.json())
  .use('/api/workspace', invoiceRoutes)
  .use('/api/workspaces', workspacesRoutes);

// The same action is exposed twice; both must behave the same way.
describe.each([
  ['invoice route', '/api/workspace/ws-1/invoices/inv-1234567890/send'],
  ['CRM route', '/api/workspaces/ws-1/crm/invoices/inv-1234567890/send'],
])('sending an invoice through the %s', (_name, url) => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assertCrm.mockResolvedValue(undefined);
    mocks.findUnique.mockResolvedValue(invoice);
    mocks.findUniqueOrThrow.mockResolvedValue({ ...invoice, status: 'SENT', sentAt: new Date() });
    mocks.updateMany.mockResolvedValue({ count: 1 });
    mocks.sendEmail.mockResolvedValue(undefined);
  });

  it('emails the PDF to the customer, then marks the invoice sent', async () => {
    const response = await request(app).post(url);
    expect(response.status).toBe(200);
    expect((response.body.data ?? response.body).status).toBe('SENT');

    const message = mocks.sendEmail.mock.calls[0][0] as EmailMessage;
    expect(message).toMatchObject({ purpose: 'invoice', to: 'sara@example.test', subject: 'Invoice inv-1234 from Clean Co' });
    expect(message.text).toContain('$169.50');
    const pdf = message.attachments![0].content.toString('latin1');
    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(1);
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: invoice.id, status: 'DRAFT' }, data: { status: 'SENT', sentAt: expect.any(Date) },
    });
    expect(mocks.sendEmail.mock.invocationCallOrder[0]).toBeLessThan(mocks.updateMany.mock.invocationCallOrder[0]);
  });

  it.each([
    ['EMAIL_NOT_CONFIGURED', 503], ['EMAIL_DELIVERY_FAILED', 502], ['EMAIL_RECIPIENT_REJECTED', 422],
  ] as const)('reports %s and leaves the invoice unsent', async (code, status) => {
    mocks.sendEmail.mockRejectedValue(new EmailError(code));
    const response = await request(app).post(url);
    expect(response.status).toBe(status);
    expect(response.body.code).toBe(code);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    ['the customer has no email', { customer: { ...invoice.customer, email: null } }, 422],
    ['there is no customer', { customer: null }, 422],
    ['it is already paid', { status: 'PAID' }, 400],
    ['it is archived', { archivedAt: new Date() }, 404],
    ['it belongs to another workspace', { workspaceId: 'ws-2' }, 404],
  ])('sends nothing when %s', async (_case, change, status) => {
    mocks.findUnique.mockResolvedValue({ ...invoice, ...change });
    const response = await request(app).post(url);
    expect(response.status).toBe(status);
    expect(mocks.sendEmail).not.toHaveBeenCalled();
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it('sends nothing for people without access', async () => {
    mocks.assertCrm.mockRejectedValue(new WorkspaceAccessError(403, 'Forbidden'));
    expect((await request(app).post(url)).status).toBe(403);
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it('warns against resending when the email went out but the status was not saved', async () => {
    mocks.updateMany.mockRejectedValue(new Error('db down'));
    const response = await request(app).post(url);
    expect(response.status).toBe(500);
    expect(response.body.code).toBe('SENT_NOT_RECORDED');
  });
});

it('does not let an edit mark a draft as sent without emailing it', async () => {
  vi.clearAllMocks();
  mocks.findUnique.mockResolvedValue(invoice);
  const response = await request(app).put('/api/workspace/ws-1/invoices/inv-1234567890').send({ status: 'SENT' });
  expect(response.status).toBe(400);
  expect(mocks.update).not.toHaveBeenCalled();
});
