import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/db.js';
import { authenticate, AuthRequest } from '../lib/auth.middleware.js';
import { EmailError } from '../lib/emailSender.js';
import { InvoiceSendError, sendInvoiceToCustomer } from '../lib/invoiceEmail.js';
import { generateStandaloneInvoicePdf } from '../lib/standaloneInvoicePdf.js';
import { assertInvoiceTargetsInWorkspace, assertWorkspaceCrmAccess, WorkspaceAccessError } from '../lib/workspaceAccess.js';

const router = Router();

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const createInvoiceSchema = z.object({
  customerId: z.string().optional(),
  orderId: z.string().optional(),
  lineItems: z.array(z.object({
    description: z.string().min(1),
    quantity: z.number().int().positive(),
    unitPrice: z.number().int().min(0), // cents
  })).min(1),
  tax: z.number().int().min(0).default(0),
  dueDate: z.string().datetime().optional(),
  notes: z.string().optional(),
});

const updateInvoiceSchema = z.object({
  lineItems: z.array(z.object({
    description: z.string().min(1),
    quantity: z.number().int().positive(),
    unitPrice: z.number().int().min(0),
  })).optional(),
  tax: z.number().int().min(0).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  notes: z.string().nullable().optional(),
  status: z.enum(['DRAFT', 'SENT', 'PAID', 'OVERDUE', 'CANCELLED']).optional(),
});

const listInvoicesSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(['DRAFT', 'SENT', 'PAID', 'OVERDUE', 'CANCELLED']).optional(),
  customerId: z.string().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  search: z.string().optional(),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function computeSubtotal(lineItems: { quantity: number; unitPrice: number }[]): number {
  return lineItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
}

function serializeInvoice(invoice: Record<string, unknown>) {
  return {
    id: invoice.id,
    workspaceId: invoice.workspaceId,
    customerId: invoice.customerId,
    customer: invoice.customer ?? null,
    orderId: invoice.orderId,
    status: invoice.status,
    lineItems: invoice.lineItems,
    subtotal: invoice.subtotal,
    tax: invoice.tax,
    total: invoice.total,
    dueDate: (invoice.dueDate as Date | null)?.toISOString() ?? null,
    sentAt: (invoice.sentAt as Date | null)?.toISOString() ?? null,
    paidAt: (invoice.paidAt as Date | null)?.toISOString() ?? null,
    pdfUrl: invoice.pdfUrl ?? null,
    notes: invoice.notes ?? null,
    createdAt: (invoice.createdAt as Date).toISOString(),
    updatedAt: (invoice.updatedAt as Date).toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

// GET /api/workspace/:workspaceId/invoices — List invoices
router.get('/:workspaceId/invoices', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const userId = req.user!.userId;

    try {
      await assertWorkspaceCrmAccess(userId, workspaceId);
    } catch (e) {
      if (e instanceof WorkspaceAccessError) {
        return res.status(403).json({ code: 'FORBIDDEN', message: 'Not a workspace member' });
      }
      throw e;
    }

    const query = listInvoicesSchema.parse(req.query);
    const where: Record<string, unknown> = {
      workspaceId,
      archivedAt: null,
    };

    if (query.status) where.status = query.status;
    if (query.customerId) where.customerId = query.customerId;
    if (query.dateFrom || query.dateTo) {
      where.createdAt = {};
      if (query.dateFrom) (where.createdAt as Record<string, unknown>).gte = new Date(query.dateFrom);
      if (query.dateTo) (where.createdAt as Record<string, unknown>).lte = new Date(query.dateTo);
    }
    if (query.search) {
      where.customer = {
        OR: [
          { displayName: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
        ],
      };
    }

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where: where as any,
        include: {
          customer: { select: { id: true, displayName: true, email: true, avatarUrl: true } },
        },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.invoice.count({ where: where as any }),
    ]);

    res.json({
      data: invoices.map(serializeInvoice),
      total,
      page: query.page,
      pageSize: query.pageSize,
    });
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Invalid query parameters', details: err.flatten() });
    }
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ code: 'INTERNAL_ERROR', message });
  }
});

// POST /api/workspace/:workspaceId/invoices — Create invoice
router.post('/:workspaceId/invoices', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const userId = req.user!.userId;

    try {
      await assertWorkspaceCrmAccess(userId, workspaceId);
    } catch (e) {
      if (e instanceof WorkspaceAccessError) {
        return res.status(403).json({ code: 'FORBIDDEN', message: 'Not a workspace member' });
      }
      throw e;
    }

    const input = createInvoiceSchema.parse(req.body);
    try {
      await assertInvoiceTargetsInWorkspace(workspaceId, input.customerId, input.orderId);
    } catch (e) {
      if (e instanceof WorkspaceAccessError) return res.status(404).json({ code: 'NOT_FOUND', message: e.message });
      throw e;
    }
    const subtotal = computeSubtotal(input.lineItems);
    const total = subtotal + input.tax;

    const invoice = await prisma.invoice.create({
      data: {
        workspaceId,
        customerId: input.customerId ?? null,
        orderId: input.orderId ?? null,
        lineItems: input.lineItems,
        subtotal,
        tax: input.tax,
        total,
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
        notes: input.notes ?? null,
        status: 'DRAFT',
      },
      include: {
        customer: { select: { id: true, displayName: true, email: true, avatarUrl: true } },
      },
    });

    res.status(201).json({ data: serializeInvoice(invoice) });
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Invalid invoice data', details: err.flatten() });
    }
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ code: 'INTERNAL_ERROR', message });
  }
});

// GET /api/workspace/:workspaceId/invoices/:id — Invoice detail
router.get('/:workspaceId/invoices/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId, id } = req.params;
    const userId = req.user!.userId;

    try {
      await assertWorkspaceCrmAccess(userId, workspaceId);
    } catch (e) {
      if (e instanceof WorkspaceAccessError) {
        return res.status(403).json({ code: 'FORBIDDEN', message: 'Not a workspace member' });
      }
      throw e;
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, displayName: true, email: true, avatarUrl: true, address: true, phone: true } },
        order: { select: { id: true, status: true, serviceCatalog: { select: { name: true } } } },
        workspace: { select: { id: true, name: true, logoUrl: true, address: true, phone: true } },
      },
    });

    if (!invoice || invoice.workspaceId !== workspaceId) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Invoice not found' });
    }

    res.json({ data: serializeInvoice(invoice) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ code: 'INTERNAL_ERROR', message });
  }
});

// PUT /api/workspace/:workspaceId/invoices/:id — Update draft invoice
router.put('/:workspaceId/invoices/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId, id } = req.params;
    const userId = req.user!.userId;

    try {
      await assertWorkspaceCrmAccess(userId, workspaceId);
    } catch (e) {
      if (e instanceof WorkspaceAccessError) {
        return res.status(403).json({ code: 'FORBIDDEN', message: 'Not a workspace member' });
      }
      throw e;
    }

    const invoice = await prisma.invoice.findUnique({ where: { id } });
    if (!invoice || invoice.workspaceId !== workspaceId) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Invoice not found' });
    }

    if (invoice.status !== 'DRAFT') {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Only draft invoices can be updated' });
    }

    const input = updateInvoiceSchema.parse(req.body);
    if (input.status === 'SENT') {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Use the send action to email this invoice' });
    }
    const data: Record<string, unknown> = {};

    if (input.lineItems) {
      data.lineItems = input.lineItems;
      const newSubtotal = computeSubtotal(input.lineItems);
      data.subtotal = newSubtotal;
      data.total = newSubtotal + (input.tax ?? invoice.tax);
    }
    if (input.tax !== undefined) {
      data.tax = input.tax;
      const currentSubtotal = (data.subtotal as number) ?? invoice.subtotal;
      data.total = currentSubtotal + input.tax;
    }
    if (input.dueDate !== undefined) data.dueDate = input.dueDate ? new Date(input.dueDate) : null;
    if (input.notes !== undefined) data.notes = input.notes;
    if (input.status) data.status = input.status;

    const updated = await prisma.invoice.update({
      where: { id },
      data,
      include: {
        customer: { select: { id: true, displayName: true, email: true, avatarUrl: true } },
      },
    });

    res.json({ data: serializeInvoice(updated) });
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Invalid invoice data', details: err.flatten() });
    }
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ code: 'INTERNAL_ERROR', message });
  }
});

// POST /api/workspace/:workspaceId/invoices/:id/send — Send invoice to customer
router.post('/:workspaceId/invoices/:id/send', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId, id } = req.params;
    const userId = req.user!.userId;

    try {
      await assertWorkspaceCrmAccess(userId, workspaceId);
    } catch (e) {
      if (e instanceof WorkspaceAccessError) {
        return res.status(403).json({ code: 'FORBIDDEN', message: 'Not a workspace member' });
      }
      throw e;
    }

    const updated = await sendInvoiceToCustomer(workspaceId, id, ['DRAFT', 'OVERDUE']);

    res.json({ data: serializeInvoice(updated) });
  } catch (err: unknown) {
    if (err instanceof InvoiceSendError || err instanceof EmailError) {
      return res.status(err.status).json({ code: err.code, message: err.message });
    }
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ code: 'INTERNAL_ERROR', message });
  }
});

// PUT /api/workspace/:workspaceId/invoices/:id/mark-paid — Mark as paid
router.put('/:workspaceId/invoices/:id/mark-paid', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId, id } = req.params;
    const userId = req.user!.userId;

    try {
      await assertWorkspaceCrmAccess(userId, workspaceId);
    } catch (e) {
      if (e instanceof WorkspaceAccessError) {
        return res.status(403).json({ code: 'FORBIDDEN', message: 'Not a workspace member' });
      }
      throw e;
    }

    const invoice = await prisma.invoice.findUnique({ where: { id } });
    if (!invoice || invoice.workspaceId !== workspaceId) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Invoice not found' });
    }

    if (invoice.status !== 'SENT' && invoice.status !== 'OVERDUE') {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Only sent or overdue invoices can be marked as paid' });
    }

    const updated = await prisma.invoice.update({
      where: { id },
      data: {
        status: 'PAID',
        paidAt: new Date(),
      },
      include: {
        customer: { select: { id: true, displayName: true, email: true, avatarUrl: true } },
      },
    });

    res.json({ data: serializeInvoice(updated) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ code: 'INTERNAL_ERROR', message });
  }
});

// DELETE /api/workspace/:workspaceId/invoices/:id — Cancel (soft-delete)
router.delete('/:workspaceId/invoices/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId, id } = req.params;
    const userId = req.user!.userId;

    try {
      await assertWorkspaceCrmAccess(userId, workspaceId);
    } catch (e) {
      if (e instanceof WorkspaceAccessError) {
        return res.status(403).json({ code: 'FORBIDDEN', message: 'Not a workspace member' });
      }
      throw e;
    }

    const invoice = await prisma.invoice.findUnique({ where: { id } });
    if (!invoice || invoice.workspaceId !== workspaceId) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Invoice not found' });
    }

    const updated = await prisma.invoice.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        archivedAt: new Date(),
      },
    });

    res.json({ data: serializeInvoice(updated) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ code: 'INTERNAL_ERROR', message });
  }
});

// GET /api/workspace/:workspaceId/invoices/:id/pdf — Generate and return PDF
router.get('/:workspaceId/invoices/:id/pdf', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId, id } = req.params;
    const userId = req.user!.userId;

    try {
      await assertWorkspaceCrmAccess(userId, workspaceId);
    } catch (e) {
      if (e instanceof WorkspaceAccessError) {
        return res.status(403).json({ code: 'FORBIDDEN', message: 'Not a workspace member' });
      }
      throw e;
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, displayName: true, email: true, address: true, phone: true } },
        workspace: { select: { id: true, name: true, logoUrl: true, address: true, phone: true, website: true, licenseNumber: true } },
      },
    });

    if (!invoice || invoice.workspaceId !== workspaceId) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Invoice not found' });
    }

    // Use the existing invoice generator or build a simple one for standalone invoices
    const { generateInvoicePdf } = await import('../lib/invoiceGenerator.js');

    let pdfBuffer: Buffer;
    try {
      // If invoice has an order, use the order-based generator
      // Only render order details for an order that belongs to this workspace.
      const ownOrder = invoice.orderId
        ? await prisma.order.findFirst({ where: { id: invoice.orderId, matchedWorkspaceId: workspaceId }, select: { id: true } })
        : null;
      if (ownOrder) {
        pdfBuffer = await generateInvoicePdf(ownOrder.id);
      } else {
        // For standalone invoices, generate a simple PDF
        pdfBuffer = await generateStandaloneInvoicePdf(invoice);
      }
    } catch (genErr) {
      // Fallback: generate a simple PDF if order-based generation fails
      pdfBuffer = await generateStandaloneInvoicePdf(invoice);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="invoice-${id.substring(0, 8)}.pdf"`);
    res.send(pdfBuffer);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ code: 'INTERNAL_ERROR', message });
  }
});

export default router;
