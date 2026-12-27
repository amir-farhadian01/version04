import { Prisma } from '@prisma/client';
import { Router, Response } from 'express';
import prisma from '../lib/db.js';
import { authenticate, AuthRequest } from '../lib/auth.middleware.js';
import { pickedWorkspaceWhere } from '../lib/customerContact.js';
import { assertWorkspaceCrmAccess, workspaceCrmCustomerScope, WorkspaceAccessError } from '../lib/workspaceAccess.js';
import { AGREED_PRICE_SELECT, agreedPackage } from '../lib/agreedPrice.js';

const router = Router();

function activeCrmNotes(workspaceId: string): Prisma.WorkspaceCustomerNoteWhereInput {
  return { workspaceId, archivedAt: null, customer: workspaceCrmCustomerScope(workspaceId) };
}

function customerNotFound(res: Response) {
  return res.status(404).json({ error: 'Customer not found' });
}

// GET /api/workspace/:workspaceId/crm/customers — List customers with order aggregation
router.get('/:workspaceId/crm/customers', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const userId = req.user!.userId;

    // Verify workspace membership
    try {
      await assertWorkspaceCrmAccess(userId, workspaceId);
    } catch (e) {
      if (e instanceof WorkspaceAccessError) {
        return res.status(403).json({ error: 'Not a workspace member' });
      }
      throw e;
    }

    const page = Math.max(1, parseInt(String(req.query.page ?? '1'), 10) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(String(req.query.pageSize ?? '20'), 10) || 20));
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    // Find all distinct customers who have orders with this workspace
    const customerWhere = workspaceCrmCustomerScope(workspaceId);

    if (search) {
      customerWhere.OR = [
        { displayName: { contains: search, mode: 'insensitive' } },
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [customers, total] = await Promise.all([
      prisma.user.findMany({
        where: customerWhere,
        select: {
          id: true,
          displayName: true,
          firstName: true,
          lastName: true,
          email: true,
          avatarUrl: true,
          phone: true,
          ordersAsCustomer: {
            where: pickedWorkspaceWhere(workspaceId),
            select: {
              id: true,
              status: true,
              updatedAt: true,
              orderContract: {
                select: {
                  currentVersion: { select: { amount: true, currency: true } },
                },
              },
              ...AGREED_PRICE_SELECT,
              matchedPackage: { select: { finalPrice: true, currency: true } },
            },
          },
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { displayName: 'asc' },
      }),
      prisma.user.count({ where: customerWhere }),
    ]);

    // Aggregate order data per customer
    const customerRows = customers.map((c) => {
      const orders = c.ordersAsCustomer;
      let totalSpent = 0;
      let completedCount = 0;
      let lastOrderDate: string | null = null;

      for (const o of orders) {
        const amount = o.orderContract?.currentVersion?.amount ?? agreedPackage(o)?.finalPrice ?? 0;
        totalSpent += amount;
        if (o.status === 'completed' || o.status === 'closed') {
          completedCount += 1;
        }
        const updated = o.updatedAt.toISOString();
        if (!lastOrderDate || updated > lastOrderDate) {
          lastOrderDate = updated;
        }
      }

      return {
        id: c.id,
        displayName: c.displayName,
        firstName: c.firstName,
        lastName: c.lastName,
        email: c.email,
        avatarUrl: c.avatarUrl,
        phone: c.phone,
        totalOrders: orders.length,
        totalSpent,
        completedOrders: completedCount,
        lastOrderDate,
      };
    });

    res.json({ data: customerRows, total, page, pageSize });
  } catch (err: unknown) {
    res.status(500).json({ error: 'CRM request failed' });
  }
});

// GET /api/workspace/:workspaceId/crm/customers/:customerId — Customer detail with order history
router.get('/:workspaceId/crm/customers/:customerId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId, customerId } = req.params;
    const userId = req.user!.userId;

    // Verify workspace membership
    try {
      await assertWorkspaceCrmAccess(userId, workspaceId);
    } catch (e) {
      if (e instanceof WorkspaceAccessError) {
        return res.status(403).json({ error: 'Not a workspace member' });
      }
      throw e;
    }

    const customer = await prisma.user.findFirst({
      where: { id: customerId, ...workspaceCrmCustomerScope(workspaceId) },
      select: {
        id: true,
        displayName: true,
        firstName: true,
        lastName: true,
        email: true,
        avatarUrl: true,
        phone: true,
        createdAt: true,
      },
    });
    if (!customer) return customerNotFound(res);

    const [orders, notes] = await Promise.all([
      prisma.order.findMany({
        where: { customerId, ...pickedWorkspaceWhere(workspaceId) },
        include: {
          serviceCatalog: { select: { name: true } },
          matchedPackage: { select: { name: true, finalPrice: true, currency: true } },
          orderContract: {
            select: {
              currentVersion: { select: { amount: true, currency: true, status: true } },
            },
          },
          customerReview: { select: { rating: true, reviewText: true, createdAt: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.workspaceCustomerNote.findMany({
        where: { ...activeCrmNotes(workspaceId), customerId },
        include: {
          author: { select: { id: true, displayName: true, avatarUrl: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const orderSummaries = orders.map((o) => ({
      id: o.id,
      serviceName: o.serviceCatalog.name,
      packageName: o.matchedPackage?.name ?? null,
      amount: o.orderContract?.currentVersion?.amount ?? agreedPackage(o)?.finalPrice ?? 0,
      currency: o.orderContract?.currentVersion?.currency ?? agreedPackage(o)?.currency ?? 'CAD',
      status: o.status,
      contractStatus: o.orderContract?.currentVersion?.status ?? null,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
      review: o.customerReview
        ? { rating: o.customerReview.rating, text: o.customerReview.reviewText, createdAt: o.customerReview.createdAt.toISOString() }
        : null,
    }));

    res.json({
      customer,
      orders: orderSummaries,
      notes,
    });
  } catch (err: unknown) {
    res.status(500).json({ error: 'CRM request failed' });
  }
});

// POST /api/workspace/:workspaceId/crm/customers/:customerId/notes — Add internal note
router.post('/:workspaceId/crm/customers/:customerId/notes', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId, customerId } = req.params;
    const userId = req.user!.userId;

    // Verify workspace membership
    try {
      await assertWorkspaceCrmAccess(userId, workspaceId);
    } catch (e) {
      if (e instanceof WorkspaceAccessError) {
        return res.status(403).json({ error: 'Not a workspace member' });
      }
      throw e;
    }

    const { content } = req.body as { content?: string };
    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ error: 'content is required' });
    }

    const note = await prisma.$transaction(async (tx) => {
      const customer = await tx.user.findFirst({
        where: { id: customerId, ...workspaceCrmCustomerScope(workspaceId) },
        select: { id: true },
      });
      if (!customer) return null;
      return tx.workspaceCustomerNote.create({
        data: { workspaceId, customerId: customer.id, authorId: userId, content: content.trim() },
        include: { author: { select: { id: true, displayName: true, avatarUrl: true } } },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (!note) return customerNotFound(res);

    res.status(201).json(note);
  } catch (err: unknown) {
    res.status(500).json({ error: 'CRM request failed' });
  }
});

// GET /api/workspace/:workspaceId/crm/customers/:customerId/notes — Get internal notes
router.get('/:workspaceId/crm/customers/:customerId/notes', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId, customerId } = req.params;
    const userId = req.user!.userId;

    // Verify workspace membership
    try {
      await assertWorkspaceCrmAccess(userId, workspaceId);
    } catch (e) {
      if (e instanceof WorkspaceAccessError) {
        return res.status(403).json({ error: 'Not a workspace member' });
      }
      throw e;
    }

    const customer = await prisma.user.findFirst({
      where: { id: customerId, ...workspaceCrmCustomerScope(workspaceId) },
      select: { id: true },
    });
    if (!customer) return customerNotFound(res);
    const notes = await prisma.workspaceCustomerNote.findMany({
      where: { ...activeCrmNotes(workspaceId), customerId },
      include: {
        author: { select: { id: true, displayName: true, avatarUrl: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ data: notes });
  } catch (err: unknown) {
    res.status(500).json({ error: 'CRM request failed' });
  }
});

// PUT /api/workspace/:workspaceId/crm/notes/:noteId — Update note
router.put('/:workspaceId/crm/notes/:noteId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId, noteId } = req.params;
    const userId = req.user!.userId;

    // Verify workspace membership
    try {
      await assertWorkspaceCrmAccess(userId, workspaceId);
    } catch (e) {
      if (e instanceof WorkspaceAccessError) {
        return res.status(403).json({ error: 'Not a workspace member' });
      }
      throw e;
    }

    const { content } = req.body as { content?: string };
    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ error: 'content is required' });
    }

    const updated = await prisma.workspaceCustomerNote.update({
      where: { ...activeCrmNotes(workspaceId), id: noteId },
      data: { content: content.trim() },
      include: {
        author: { select: { id: true, displayName: true, avatarUrl: true } },
      },
    });

    res.json(updated);
  } catch (err: unknown) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      return res.status(404).json({ error: 'Note not found' });
    }
    res.status(500).json({ error: 'CRM request failed' });
  }
});

// DELETE /api/workspace/:workspaceId/crm/notes/:noteId — Soft-delete note
router.delete('/:workspaceId/crm/notes/:noteId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId, noteId } = req.params;
    const userId = req.user!.userId;

    // Verify workspace membership
    try {
      await assertWorkspaceCrmAccess(userId, workspaceId);
    } catch (e) {
      if (e instanceof WorkspaceAccessError) {
        return res.status(403).json({ error: 'Not a workspace member' });
      }
      throw e;
    }

    const archived = await prisma.workspaceCustomerNote.updateMany({
      where: { ...activeCrmNotes(workspaceId), id: noteId },
      data: { archivedAt: new Date() },
    });
    if (archived.count === 0) return res.status(404).json({ error: 'Note not found' });

    res.json({ success: true });
  } catch (err: unknown) {
    res.status(500).json({ error: 'CRM request failed' });
  }
});

export default router;
