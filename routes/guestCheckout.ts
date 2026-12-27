import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import { Prisma, type User } from '@prisma/client';
import prisma from '../lib/db.js';
import { normalizeEmail } from '../lib/accountEmail.js';
import { authLimiter } from '../lib/rateLimiter.js';
import {
  PROVIDER_NOT_ELIGIBLE_RESPONSE,
  ProviderNotEligibleError,
  requireBookablePackage,
} from '../lib/providerEligibility.js';

const router = Router();
const GUEST_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ephemeralGuestTokenSecret = crypto.randomBytes(32).toString('base64url');

function guestTokenSecret(): string {
  return process.env.JWT_SECRET || ephemeralGuestTokenSecret;
}

// Marks a token that covers one order. Tokens without it are no longer accepted.
const GUEST_ORDER_TOKEN_PREFIX = 'order:';

export function createGuestTrackingToken(orderId: string, now = Date.now()): string {
  const payload = Buffer.from(`${GUEST_ORDER_TOKEN_PREFIX}${orderId}:${now + GUEST_TOKEN_TTL_MS}`).toString('base64url');
  const signature = crypto.createHmac('sha256', guestTokenSecret()).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

/** Returns the id of the one order this token covers, or null. */
export function verifyGuestTrackingToken(token: string, now = Date.now()): string | null {
  const [payload, suppliedSignature, extra] = token.split('.');
  if (!payload || !suppliedSignature || extra) return null;
  const expectedSignature = crypto
    .createHmac('sha256', guestTokenSecret())
    .update(payload)
    .digest('base64url');
  const supplied = Buffer.from(suppliedSignature);
  const expected = Buffer.from(expectedSignature);
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) return null;

  const decoded = Buffer.from(payload, 'base64url').toString('utf8');
  const separator = decoded.lastIndexOf(':');
  if (!decoded.startsWith(GUEST_ORDER_TOKEN_PREFIX) || separator <= GUEST_ORDER_TOKEN_PREFIX.length) return null;
  const orderId = decoded.slice(GUEST_ORDER_TOKEN_PREFIX.length, separator);
  const expiresAt = Number(decoded.slice(separator + 1));
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now) return null;
  return orderId;
}

class GuestContactInUseError extends Error {}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

/** The guest account of this address, if any. Throws when a real account uses the address. */
async function findGuestAccount(tx: Prisma.TransactionClient, rawEmail: string): Promise<User | null> {
  const email = rawEmail.trim().toLowerCase();
  const normalizedEmail = normalizeEmail(email);
  // Older accounts may have no normalised address, so every match counts.
  const candidates = await tx.user.findMany({
    where: { OR: [{ normalizedEmail }, { email: { equals: email, mode: 'insensitive' } }] },
  });
  const accounts = candidates.filter(
    (user) => user.normalizedEmail === normalizedEmail || user.email.toLowerCase() === email,
  );
  if (accounts.some((user) => !user.isGuest || user.password || user.googleId || user.appleId)) {
    throw new GuestContactInUseError();
  }
  return accounts[0] ?? null;
}

/** One answer for a used email and a used phone number, without saying which. */
const GUEST_CONTACT_IN_USE_RESPONSE = {
  code: 'SIGN_IN_REQUIRED',
  error: 'These contact details are already in use. Sign in if you have an account, or use a different email or phone number.',
} as const;

// In-memory store for guest wizard prefill (TTL-based, not for production)
// In production, use Redis with TTL
const prefills = new Map<string, { data: Record<string, unknown>; expiresAt: number }>();

// Clean expired prefills every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, val] of prefills) {
    if (val.expiresAt <= now) prefills.delete(key);
  }
}, 5 * 60 * 1000);

/** The database makes ids in more than one format; the lookup decides whether one exists. */
const recordId = z.string().min(1).max(64);

// ─── Zod schema for wizard prefill ──────────────────────────────────────────
const wizardPrefillSchema = z.object({
  servicePackageId: recordId.optional(),
  serviceCatalogId: recordId.optional(),
  description: z.string().min(20).max(2000).optional(),
  scheduledAt: z.string().datetime().optional(),
  address: z.string().min(5).max(500).optional(),
  urgency: z.enum(['standard', 'urgent', 'emergency']).optional(),
  answers: z.record(z.string(), z.unknown()).optional(),
  photos: z.array(z.string()).optional(),
  bookingMode: z.enum(['booking', 'direct_booking', 'hybrid', 'quote_first', 'walk_in', 'inherit_from_catalog']).optional(),
  source: z.enum(['wizard', 'explorer', 'direct', 'reorder']).optional(),
});

// ─── Zod schema for guest checkout ───────────────────────────────────────────
const guestCheckoutSchema = z.object({
  servicePackageId: recordId,
  description: z.string().min(20, 'description must be at least 20 characters').max(2000, 'description must be at most 2000 characters'),
  scheduledAt: z.string().datetime().optional(),
  contactName: z.string().min(2, 'name must be at least 2 characters').max(100),
  contactPhone: z.string().min(10, 'phone must be at least 10 characters').max(20),
  contactEmail: z.string().email('invalid email address'),
  address: z.string().min(5, 'address must be at least 5 characters').max(500),
  urgency: z.enum(['standard', 'urgent', 'emergency']).optional().default('standard'),
});

/**
 * POST /api/guest/checkout
 * Create an order without authentication.
 *
 * Flow:
 * 1. Validate guest input
 * 2. Resolve the package; its business must be eligible for a booking
 * 3. Find or create a guest user account (isGuest = true); an email of a real account is refused
 * 4. Create the order with entryPoint = 'guest'
 * 5. Return the order with a guest token that covers this order only
 */
router.post('/checkout', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = guestCheckoutSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten(),
      });
      return;
    }

    const {
      servicePackageId,
      description,
      scheduledAt,
      contactName,
      contactPhone,
      contactEmail,
      address,
      urgency,
    } = parsed.data;

    // ── Verify the service package exists and is active ────────────────────
    const pkg = await prisma.providerServicePackage.findUnique({
      where: { id: servicePackageId },
      include: { serviceCatalog: true },
    });

    if (!pkg || !pkg.isActive || pkg.archivedAt) {
      res.status(404).json({ error: 'Service package not found or inactive' });
      return;
    }

    // ── Guest account and order are saved together, or not at all ──────────
    const saveOrder = () => prisma.$transaction(async (tx) => {
      await requireBookablePackage(tx, {
        packageId: pkg.id,
        providerId: pkg.providerId,
        workspaceId: pkg.workspaceId,
      });

      let user = await findGuestAccount(tx, contactEmail);
      if (!user) {
        const nameParts = contactName.trim().split(/\s+/);
        user = await tx.user.create({
          data: {
            email: contactEmail.trim().toLowerCase(),
            normalizedEmail: normalizeEmail(contactEmail),
            firstName: nameParts[0] || contactName,
            lastName: nameParts.slice(1).join(' ') || 'Guest',
            phone: contactPhone,
            role: 'customer',
            isGuest: true,
          },
        });
      }

      // Order model requires: serviceCatalogId, schemaSnapshot, answers, photos,
      // description, scheduleFlexibility, address
      return tx.order.create({
        data: {
          customerId: user.id,
          serviceCatalogId: pkg.serviceCatalogId,
          schemaSnapshot: pkg.serviceCatalog.dynamicFieldsSchema ?? {},
          answers: {},
          photos: [],
          description,
          scheduleFlexibility: 'asap',
          address,
          entryPoint: 'guest',
          urgency,
          status: 'submitted',
          phase: 'order',
          scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
        },
      });
    });

    // Two first requests of one guest may arrive together: the second finds the account on a retry.
    const order = await saveOrder().catch((error: unknown) => {
      if (isUniqueViolation(error)) return saveOrder();
      throw error;
    });

    const guestToken = createGuestTrackingToken(order.id);

    res.status(201).json({
      data: {
        order: {
          id: order.id,
          status: order.status,
          description: order.description,
          createdAt: order.createdAt,
        },
        guestToken,
        message: 'Order created. Sign up to track your order.',
      },
    });
  } catch (err) {
    if (err instanceof ProviderNotEligibleError) {
      res.status(409).json(PROVIDER_NOT_ELIGIBLE_RESPONSE);
      return;
    }
    if (err instanceof GuestContactInUseError || isUniqueViolation(err)) {
      res.status(409).json(GUEST_CONTACT_IN_USE_RESPONSE);
      return;
    }
    next(err);
  }
});

/**
 * GET /api/guest/orders/:token
 * Track a guest order using the guest token.
 *
 * The token is signed, expires after seven days and covers one order.
 * The answer is a list with that order, without address or contact details.
 */
router.get('/orders/:token', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { token } = req.params;

    const orderId = verifyGuestTrackingToken(token);
    if (!orderId) {
      res.status(400).json({ error: 'Invalid token' });
      return;
    }

    const orders = await prisma.order.findMany({
      where: { id: orderId, entryPoint: 'guest' },
      select: {
        id: true,
        status: true,
        description: true,
        scheduledAt: true,
        createdAt: true,
        matchedPackage: { select: { name: true } },
      },
    });

    res.json({ data: orders });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/guest/wizard/prefill
 * Store wizard state before redirecting to login.
 *
 * The frontend calls this when a guest has filled the wizard
 * and clicks "Submit". The wizard data is stored with a token
 * that is passed as a query parameter in the redirect URL.
 *
 * Body: any wizard state (validated loosely)
 * Response: { data: { prefillToken: string, redirectUrl: string } }
 */
router.post('/wizard/prefill', (req: Request, res: Response) => {
  try {
    const parsed = wizardPrefillSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten(),
      });
      return;
    }

    const token = crypto.randomBytes(32).toString('hex');
    prefills.set(token, {
      data: parsed.data as Record<string, unknown>,
      expiresAt: Date.now() + 30 * 60 * 1000, // 30 min TTL
    });

    res.json({
      data: {
        prefillToken: token,
        redirectUrl: `/auth/login?returnTo=/orders/new?prefill=${token}`,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to store wizard prefill' });
  }
});

/**
 * GET /api/guest/wizard/prefill/:token
 * Retrieve stored wizard state by prefill token.
 *
 * Called by the frontend after login to restore wizard state.
 * The token is deleted after retrieval (single-use).
 */
router.get('/wizard/prefill/:token', (req: Request, res: Response) => {
  try {
    const { token } = req.params;
    const entry = prefills.get(token);

    if (!entry || entry.expiresAt <= Date.now()) {
      prefills.delete(token);
      res.status(404).json({ error: 'Prefill token not found or expired' });
      return;
    }

    // Delete after retrieval (single-use)
    prefills.delete(token);

    res.json({ data: entry.data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve wizard prefill' });
  }
});

export default router;
