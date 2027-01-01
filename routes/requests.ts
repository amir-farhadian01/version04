import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/db.js';
import { authenticate, AuthRequest } from '../lib/auth.middleware.js';
import { publish } from '../lib/bus.js';

const router = Router();

const createSchema = z.object({
  serviceId: z.string().min(1).max(60),
  providerId: z.string().min(1).max(60),
  details: z.string().max(4000).optional(),
});
const statusSchema = z.object({ status: z.enum(['pending', 'accepted', 'rejected', 'in_progress', 'completed', 'cancelled']) });

const isStaff = (req: AuthRequest) => ['owner', 'platform_admin', 'support'].includes(req.user!.role);

/** A request belongs to its customer and its provider; the support team may open every one. */
const mayOpen = (req: AuthRequest, request: { customerId: string; providerId: string }) =>
  isStaff(req) || req.user!.userId === request.customerId || req.user!.userId === request.providerId;

// GET /api/requests
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  const { userId } = req.user!;
  try {
    const where = isStaff(req) ? {} : { OR: [{ customerId: userId }, { providerId: userId }] };

    const requests = await prisma.request.findMany({
      where,
      include: {
        customer: { select: { id: true, displayName: true, email: isStaff(req), avatarUrl: true } },
        provider: { select: { id: true, displayName: true, email: isStaff(req), avatarUrl: true } },
        service: { select: { id: true, title: true, price: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(requests);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/requests/:id
router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const request = await prisma.request.findUnique({
      where: { id: req.params.id },
      include: {
        customer: { select: { id: true, displayName: true, email: isStaff(req) } },
        provider: { select: { id: true, displayName: true, email: isStaff(req) } },
        service: true,
        contracts: true,
      },
    });
    if (!request || !mayOpen(req, request)) return res.status(404).json({ error: 'Not found' });
    res.json(request);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Helper function to check KYC level 2
async function checkKycLevel2(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isVerified: true, phone: true },
  });

  const kyc = await prisma.kYC.findUnique({
    where: { userId },
  });

  const emailVerified = user?.isVerified ?? false;
  const phoneVerified = !!user?.phone && user.phone.length > 0;
  const identityVerified = kyc?.status === 'verified' && kyc?.type === 'personal';

  // Level 1: email or phone verified
  // Level 2: identity verified
  return identityVerified && (emailVerified || phoneVerified);
}

// POST /api/requests
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  const body = createSchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: 'Missing required fields' });
  const { serviceId, providerId, details } = body.data;

  try {
    // Check KYC Level 2
    const hasKycLevel2 = await checkKycLevel2(req.user!.userId);
    if (!hasKycLevel2) {
      return res.status(403).json({
        error: 'KYC Level 2 Required',
        message: 'You must complete identity verification (KYC Level 2) before placing orders.',
        details: {
          required: 'KYC Level 2 (Identity Verification)',
          redirect: '/kyc',
          steps: [
            'Verify your email address',
            'Verify your phone number',
            'Submit a valid ID (Passport, Driver\'s License, or National ID)',
          ],
        },
      });
    }

    // A request opens a conversation, so it may only name the person who offers the service.
    const service = await prisma.service.findUnique({ where: { id: serviceId }, select: { providerId: true, archivedAt: true } });
    if (!service || service.archivedAt || service.providerId !== providerId) {
      return res.status(404).json({ error: 'Service not found' });
    }

    const request = await prisma.request.create({
      data: { customerId: req.user!.userId, serviceId, providerId, details },
    });

    await publish('request.created', { requestId: request.id, customerId: req.user!.userId, providerId });

    // Create notification for provider
    await prisma.notification.create({
      data: {
        userId: providerId,
        title: 'New Service Request',
        message: 'You have a new service request',
        type: 'request',
        link: `/dashboard?tab=requests`,
      },
    });

    res.status(201).json(request);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/requests/:id/status
router.put('/:id/status', authenticate, async (req: AuthRequest, res: Response) => {
  const body = statusSchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: 'Invalid status' });
  const { status } = body.data;
  try {
    const request = await prisma.request.findUnique({ where: { id: req.params.id } });
    if (!request || !mayOpen(req, request)) return res.status(404).json({ error: 'Not found' });
    // The customer can only call a request off; the answer to it is the provider's.
    if (!isStaff(req) && req.user!.userId !== request.providerId && status !== 'cancelled') {
      return res.status(403).json({ error: 'Only the provider can change this' });
    }

    const updated = await prisma.request.update({
      where: { id: req.params.id },
      data: { status },
    });
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
