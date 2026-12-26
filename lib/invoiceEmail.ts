// ---------------------------------------------------------------------------
// Emails an invoice to its customer. The invoice becomes SENT only after the
// email provider has accepted the message.
// ---------------------------------------------------------------------------
import type { InvoiceStatus } from '@prisma/client';
import prisma from './db.js';
import { sendEmail } from './emailSender.js';
import { formatCents } from './invoiceGenerator.js';
import { generateStandaloneInvoicePdf } from './standaloneInvoicePdf.js';

const INVOICE_SEND_ERRORS = {
  NOT_FOUND: { status: 404, message: 'Invoice not found' },
  BAD_REQUEST: { status: 400, message: 'Invoice cannot be sent in its current status' },
  CUSTOMER_EMAIL_MISSING: { status: 422, message: 'This customer has no email address, so the invoice was not sent.' },
  SENT_NOT_RECORDED: {
    status: 500,
    message: 'The invoice was emailed, but its status could not be updated. Do not send it again.',
  },
} as const;

export class InvoiceSendError extends Error {
  readonly status: number;

  constructor(public readonly code: keyof typeof INVOICE_SEND_ERRORS) {
    super(INVOICE_SEND_ERRORS[code].message);
    this.name = 'InvoiceSendError';
    this.status = INVOICE_SEND_ERRORS[code].status;
  }
}

const customerSelect = { id: true, displayName: true, email: true, avatarUrl: true } as const;

/**
 * Emails the invoice with its PDF attached, then marks it SENT.
 * Throws InvoiceSendError or EmailError; except for SENT_NOT_RECORDED, a throw
 * means nothing was sent and the invoice is unchanged.
 */
export async function sendInvoiceToCustomer(
  workspaceId: string,
  invoiceId: string,
  sendableStatuses: readonly InvoiceStatus[],
) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      customer: { select: { ...customerSelect, address: true } },
      workspace: { select: { name: true, address: true, phone: true } },
    },
  });
  if (!invoice || invoice.workspaceId !== workspaceId || invoice.archivedAt) throw new InvoiceSendError('NOT_FOUND');
  if (!sendableStatuses.includes(invoice.status)) throw new InvoiceSendError('BAD_REQUEST');
  const to = invoice.customer?.email?.trim();
  if (!to) throw new InvoiceSendError('CUSTOMER_EMAIL_MISSING');

  const number = invoice.id.substring(0, 8);
  // The customer's copy must not say DRAFT.
  const pdf = await generateStandaloneInvoicePdf({ ...invoice, status: 'SENT' });
  await sendEmail({
    purpose: 'invoice',
    to,
    subject: `Invoice ${number} from ${invoice.workspace.name}`,
    text: [
      `Hello${invoice.customer?.displayName ? ` ${invoice.customer.displayName}` : ''},`,
      `${invoice.workspace.name} has sent you invoice ${number} for ${formatCents(invoice.total)}.`,
      ...(invoice.dueDate ? [`Due date: ${invoice.dueDate.toISOString().split('T')[0]}`] : []),
      'The invoice is attached as a PDF.',
    ].join('\n\n'),
    attachments: [{ filename: `invoice-${number}.pdf`, contentType: 'application/pdf', content: pdf }],
  });

  try {
    // Guarded by the status read above, so a payment or cancellation recorded
    // while the email was going out is not overwritten.
    await prisma.invoice.updateMany({
      where: { id: invoice.id, status: invoice.status },
      data: { status: 'SENT', sentAt: new Date() },
    });
    return await prisma.invoice.findUniqueOrThrow({
      where: { id: invoice.id },
      include: { customer: { select: customerSelect } },
    });
  } catch {
    throw new InvoiceSendError('SENT_NOT_RECORDED');
  }
}
