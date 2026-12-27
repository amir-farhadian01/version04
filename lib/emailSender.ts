// ---------------------------------------------------------------------------
// Email sender
// The one place that talks to the email provider (Postmark). Callers either get
// a resolved promise (the provider accepted the message) or an EmailError.
// Changing provider means changing this file only.
// ---------------------------------------------------------------------------
import { incrementOperationalMetric } from './observability.js';

const POSTMARK_ENDPOINT = 'https://api.postmarkapp.com/email';
const POSTMARK_DEFAULT_STREAM = 'outbound';
const SEND_TIMEOUT_MS = 10_000;
/** Postmark error code for an address it has deactivated (hard bounce, spam complaint, suppression). */
const POSTMARK_INACTIVE_RECIPIENT = 406;

export type EmailPurpose = 'password_reset' | 'email_changed' | 'invoice';
export type EmailErrorCode = 'EMAIL_NOT_CONFIGURED' | 'EMAIL_RECIPIENT_REJECTED' | 'EMAIL_DELIVERY_FAILED';

const EMAIL_ERRORS: Record<EmailErrorCode, { status: number; message: string }> = {
  EMAIL_NOT_CONFIGURED: { status: 503, message: 'Email sending is not set up yet, so nothing was sent.' },
  EMAIL_RECIPIENT_REJECTED: { status: 422, message: 'This email address cannot receive messages, so nothing was sent.' },
  EMAIL_DELIVERY_FAILED: { status: 502, message: 'The email could not be sent. Please try again.' },
};

/** Its message is safe to show to users: it never contains an address, a token or provider text. */
export class EmailError extends Error {
  readonly status: number;

  constructor(public readonly code: EmailErrorCode) {
    super(EMAIL_ERRORS[code].message);
    this.name = 'EmailError';
    this.status = EMAIL_ERRORS[code].status;
  }
}

export interface EmailAttachment {
  filename: string;
  contentType: string;
  content: Buffer;
}

export interface EmailMessage {
  purpose: EmailPurpose;
  to: string;
  subject: string;
  text: string;
  attachments?: EmailAttachment[];
}

interface ProviderFailure {
  httpStatus?: number;
  providerCode?: number;
}

function readConfig(): { token: string; from: string; stream: string } | null {
  const token = process.env.POSTMARK_SERVER_TOKEN?.trim();
  const from = process.env.POSTMARK_FROM_EMAIL?.trim();
  if (!token || !from) return null;
  return { token, from, stream: process.env.POSTMARK_MESSAGE_STREAM?.trim() || POSTMARK_DEFAULT_STREAM };
}

export function isEmailConfigured(): boolean {
  return readConfig() !== null;
}

/** Records the failure without the recipient, subject, body or provider message. */
function fail(purpose: EmailPurpose, code: EmailErrorCode, details: ProviderFailure = {}): EmailError {
  incrementOperationalMetric('email_failures_total');
  console.error(JSON.stringify({
    timestamp: new Date().toISOString(), level: 'error', event: 'email_send_failed', purpose, code, ...details,
  }));
  return new EmailError(code);
}

async function readProviderCode(response: globalThis.Response): Promise<number | undefined> {
  const body: unknown = await response.json().catch(() => null);
  if (body && typeof body === 'object' && 'ErrorCode' in body && typeof body.ErrorCode === 'number') return body.ErrorCode;
  return undefined;
}

/** Resolves only when the provider has accepted the message. Throws EmailError otherwise. */
export async function sendEmail(message: EmailMessage): Promise<void> {
  const config = readConfig();
  if (!config) throw fail(message.purpose, 'EMAIL_NOT_CONFIGURED');

  let response: globalThis.Response;
  try {
    response = await fetch(POSTMARK_ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'x-postmark-server-token': config.token,
      },
      body: JSON.stringify({
        From: config.from,
        To: message.to,
        Subject: message.subject.replace(/\s+/g, ' ').trim(),
        TextBody: message.text,
        MessageStream: config.stream,
        // Tracking would rewrite links, including single-use password reset links.
        TrackOpens: false,
        TrackLinks: 'None',
        ...(message.attachments?.length && {
          Attachments: message.attachments.map((file) => ({
            Name: file.filename, ContentType: file.contentType, Content: file.content.toString('base64'),
          })),
        }),
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
  } catch {
    throw fail(message.purpose, 'EMAIL_DELIVERY_FAILED');
  }

  const providerCode = await readProviderCode(response);
  if (response.ok && providerCode === 0) return;
  throw fail(
    message.purpose,
    providerCode === POSTMARK_INACTIVE_RECIPIENT ? 'EMAIL_RECIPIENT_REJECTED' : 'EMAIL_DELIVERY_FAILED',
    { httpStatus: response.status, providerCode },
  );
}
