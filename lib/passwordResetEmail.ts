import { EmailError, isEmailConfigured, sendEmail } from './emailSender.js';
import { createPasswordResetToken, PASSWORD_RESET_TTL_MS } from './passwordReset.js';

const RESET_PATH = '/auth/reset-password';

/** APP_URL is the public address of the web app, which serves the reset page. */
function webAppUrl(): string | null {
  const value = process.env.APP_URL?.trim();
  if (!value || !/^https?:\/\//i.test(value) || !URL.canParse(value)) return null;
  return value.replace(/\/+$/, '');
}

/** True when a reset email could be sent. Says nothing about any particular account. */
export function isPasswordResetEmailReady(): boolean {
  return isEmailConfigured() && webAppUrl() !== null;
}

/** Issues a single-use token and emails its link, or returns false when the last one was sent a moment ago and still works. Throws EmailError if the email was not accepted. */
export async function sendPasswordResetEmail(user: { id: string; email: string }): Promise<boolean> {
  const baseUrl = webAppUrl();
  if (!baseUrl || !isEmailConfigured()) throw new EmailError('EMAIL_NOT_CONFIGURED');

  const token = await createPasswordResetToken(user.id);
  if (!token) return false;
  await sendEmail({
    purpose: 'password_reset',
    to: user.email,
    subject: 'Reset your Neighborly password',
    text: [
      'We received a request to reset your Neighborly password.',
      `Choose a new password here:\n${baseUrl}${RESET_PATH}?token=${encodeURIComponent(token)}`,
      `This link works once and expires in ${PASSWORD_RESET_TTL_MS / 60_000} minutes.`,
      'If you did not ask for this, you can ignore this email. Your password has not changed.',
    ].join('\n\n'),
  });
  return true;
}

/** Tells the old address that the account has a new one, so that its owner notices a change by somebody else. */
export async function sendEmailChangedNotice(oldEmail: string): Promise<void> {
  if (!isEmailConfigured()) return;
  await sendEmail({
    purpose: 'email_changed',
    to: oldEmail,
    subject: 'Your Neighborly email address was changed',
    text: [
      'The email address of your Neighborly account was changed. This address no longer signs you in.',
      'If you did not do this, please contact us at once.',
    ].join('\n\n'),
  });
}
