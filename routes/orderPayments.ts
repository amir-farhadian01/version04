import { Router, type Response } from 'express';
import { OrderStatus, Prisma } from '@prisma/client';
import prisma from '../lib/db.js';
import { authenticate, type AuthRequest } from '../lib/auth.middleware.js';
import {
  notifyPaymentCaptured,
} from '../lib/orderLifecycleNotifications.js';
import {
  evaluateOrderPaymentGate,
  getCapturedPayment,
  getOrderPaymentSummary,
  PAYMENT_GATE_CODE_CONTRACT_APPROVAL_REQUIRED,
} from '../lib/orderPayments.js';
import { phaseFromStatus } from '../lib/orderPhase.js';
import { capturePaymentForOrder, initiatePaymentForOrder } from '../lib/stripeService.js';
import { paymentProviders } from '../lib/paymentProvider.js';
import { actsForBusinessOf } from '../lib/workspaceAccess.js';
import { userHasActiveInboxAttemptForOrder } from '../lib/orderNegotiationAccess.js';

const router = Router({ mergeParams: true });
router.use(authenticate);

const STAFF_ROLES = new Set(['owner', 'platform_admin', 'support', 'finance']);

type PaymentStatusAudience = 'deny' | 'full' | 'inbox_preview';

async function paymentStatusAudience(
  order: { id: string; customerId: string; matchedProviderId: string | null; matchedWorkspaceId: string | null },
  req: AuthRequest,
): Promise<PaymentStatusAudience> {
  const uid = req.user?.userId;
  const role = req.user?.role;
  if (!uid || !role) return 'deny';
  if (uid === order.customerId || STAFF_ROLES.has(role)) return 'full';
  if (await actsForBusinessOf(uid, order)) return 'full';
  if (!order.matchedProviderId && (await userHasActiveInboxAttemptForOrder(uid, order.id))) {
    return 'inbox_preview';
  }
  return 'deny';
}

router.get('/status', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    if (!orderId) return res.status(400).json({ error: 'orderId is required' });
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, customerId: true, matchedProviderId: true, matchedWorkspaceId: true },
    });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const audience = await paymentStatusAudience(order, req);
    if (audience === 'deny') return res.status(403).json({ error: 'Forbidden' });
    if (audience === 'inbox_preview') {
      return res.json({
        orderId,
        readOnly: true,
        code: 'PAYMENT_CUSTOMER_AFTER_CONTRACT',
        lockReason:
          'Payment sessions are created by the customer after contract approval (ADR-0048). Status details appear here once your workspace is matched and the order advances.',
        orderStatus: 'pending_contract_approval',
        approvedContractVersionId: null,
        payment: null,
      });
    }
    const gate = await evaluateOrderPaymentGate(orderId);
    const payment = await getOrderPaymentSummary(orderId);

    // Include escrow payment info
    let escrowPayment = null;
    try {
      const p = await prisma.payment.findUnique({ where: { orderId } });
      if (p) {
        escrowPayment = {
          id: p.id,
          amount: p.amount,
          commission: p.commission,
          deduction: p.deduction,
          status: p.status,
          escrowReleaseAt: p.escrowReleaseAt?.toISOString() ?? null,
          createdAt: p.createdAt.toISOString(),
        };
      }
    } catch {
      // non-fatal — escrow info is supplementary
    }

    return res.json({
      orderId,
      orderStatus: gate.ok ? 'contracted' : 'pending_contract_approval',
      approvedContractVersionId: gate.ok ? gate.contractVersionId : null,
      payment:
        payment.status === 'none'
          ? null
          : {
              id: payment.lastTransactionId ?? '',
              amount: payment.lastAmount ?? 0,
              status: payment.status === 'paid' ? 'paid' : 'pending',
              kind: payment.status === 'paid' ? 'capture' : 'session',
              timestamp: payment.lastCreatedAt ?? new Date().toISOString(),
            },
      escrow: escrowPayment,
    });
  } catch (err: unknown) {
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/session', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    const userId = req.user!.userId;
    if (!orderId) return res.status(400).json({ error: 'orderId is required' });
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, customerId: true, matchedWorkspaceId: true },
    });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.customerId !== userId) return res.status(403).json({ error: 'Only the customer can create payment sessions' });

    const gate = await evaluateOrderPaymentGate(orderId);
    if (gate.ok === false) {
      return res.status(409).json({
        error: gate.message,
        code: PAYMENT_GATE_CODE_CONTRACT_APPROVAL_REQUIRED,
      });
    }
    if (await getCapturedPayment(orderId)) {
      return res.status(409).json({ error: 'This order is paid already', code: 'ALREADY_PAID' });
    }
    if (!paymentProviders.stripe.availability().enabled) {
      return res.status(503).json({
        error: 'Payment provider is unavailable for this environment',
        code: 'PAYMENT_PROVIDER_DISABLED',
      });
    }

    const providerSession = await initiatePaymentForOrder({
      orderId,
      amount: gate.amount,
      currency: gate.currency,
    });
    if (!providerSession.stripeResult.success || !providerSession.stripeResult.paymentIntentId) {
      return res.status(503).json({
        error: 'Payment provider session is unavailable',
        code: 'PAYMENT_SESSION_UNAVAILABLE',
      });
    }
    const providerReference = providerSession.stripeResult.paymentIntentId;

    await prisma.$transaction(async (tx) => {
      await tx.transaction.create({
        data: {
          type: 'income',
          amount: gate.amount,
          category: 'order_payment_session',
          description: `order:${orderId}|contractVersion:${gate.contractVersionId}|currency:${gate.currency}|providerReference:${providerReference}`,
          customerId: order.customerId,
          companyId: order.matchedWorkspaceId ?? undefined,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'PAYMENT_SESSION_CREATED',
          resourceType: 'order',
          resourceId: orderId,
          metadata: {
            amount: gate.amount,
            currency: gate.currency,
            contractVersionId: gate.contractVersionId,
            providerReference,
          } as Prisma.InputJsonValue,
        },
      });
    });

    return res.json({
      session: {
        id: providerReference,
        status: 'pending',
        paymentUrl: null,
        clientSecret: providerSession.stripeResult.clientSecret,
        amount: gate.amount,
        currency: gate.currency,
        createdAt: new Date().toISOString(),
      },
    });
  } catch (err: unknown) {
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/confirm', async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.params.orderId;
    const userId = req.user!.userId;
    if (!orderId) return res.status(400).json({ error: 'orderId is required' });
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, customerId: true, matchedWorkspaceId: true, phase: true },
    });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.customerId !== userId && !STAFF_ROLES.has(req.user!.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const gate = await evaluateOrderPaymentGate(orderId);
    if (gate.ok === false) {
      return res.status(409).json({
        error: gate.message,
        code: PAYMENT_GATE_CODE_CONTRACT_APPROVAL_REQUIRED,
      });
    }

    if (!paymentProviders.stripe.availability().enabled) {
      return res.status(503).json({
        error: 'Payment provider is unavailable for this environment',
        code: 'PAYMENT_PROVIDER_DISABLED',
      });
    }

    const providerCapture = await capturePaymentForOrder(orderId);
    if (!providerCapture.success) {
      return res.status(502).json({
        error: 'Payment provider did not confirm capture',
        code: 'PAYMENT_CAPTURE_FAILED',
      });
    }

    const status = await prisma.$transaction(async (tx) => {
      const existingCapture = await tx.transaction.findFirst({
        where: {
          category: 'order_payment_capture',
          description: { startsWith: `order:${orderId}|` },
        },
        select: { id: true },
      });
      if (!existingCapture) await tx.transaction.create({
        data: {
          type: 'income',
          amount: gate.amount,
          category: 'order_payment_capture',
          description: `order:${orderId}|contractVersion:${gate.contractVersionId}|currency:${gate.currency}|capturedAt:${new Date().toISOString()}`,
          customerId: order.customerId,
          companyId: order.matchedWorkspaceId ?? undefined,
        },
      });
      // The money is recorded in any case. Work that has started, or an order that was cancelled, does not go back.
      await tx.order.updateMany({
        where: { id: orderId, status: OrderStatus.contracted },
        data: { status: OrderStatus.paid, phase: phaseFromStatus(OrderStatus.paid, order.phase) },
      });
      const existingAudit = await tx.auditLog.findFirst({
        where: { action: 'PAYMENT_CAPTURED', resourceType: 'order', resourceId: orderId },
        select: { id: true },
      });
      if (!existingAudit) await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'PAYMENT_CAPTURED',
          resourceType: 'order',
          resourceId: orderId,
          metadata: {
            amount: gate.amount,
            currency: gate.currency,
            contractVersionId: gate.contractVersionId,
          } as Prisma.InputJsonValue,
        },
      });
      return (await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { status: true } })).status;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    // Notify customer that payment was captured (non-fatal)
    try {
      await notifyPaymentCaptured(orderId, gate.amount);
    } catch (notifyErr) {
      console.error('Failed to notify payment captured:', notifyErr);
      // non-fatal — payment is already captured
    }

    return res.json({ ok: true, orderId, status });
  } catch (err: unknown) {
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
