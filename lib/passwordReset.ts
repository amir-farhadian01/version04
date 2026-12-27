// ---------------------------------------------------------------------------
// Password Reset Tokens
// Issues and consumes single-use password reset tokens. Tokens are stored as
// SHA-256 hashes (never in plaintext) and expire after a short TTL.
// ---------------------------------------------------------------------------
import { createHash, randomBytes } from 'crypto';
import prisma from './db.js';

export const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000; // 15 minutes
const COOLDOWN_MS = 60 * 1000;
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Ends every open reset link of a person, for example after the password or email changed. */
export async function endPasswordResetTokens(
  userId: string,
  db: Pick<typeof prisma, 'passwordResetToken'> = prisma,
): Promise<void> {
  // The rows stay for an hour, because they are also the count of what was sent.
  await db.passwordResetToken.updateMany({
    where: { userId, usedAt: null, expiresAt: { gt: new Date() } },
    data: { expiresAt: new Date() },
  });
}

/**
 * Create a new password reset token for a user. Any previous outstanding
 * tokens for that user are invalidated (one active link at a time).
 * Returns the plaintext token to embed in the reset link, or null when this
 * person got a link a moment ago or too many in the last hour, and that link
 * still works. So nobody can block a recovery by asking again and again.
 */
export async function createPasswordResetToken(userId: string): Promise<string | null> {
  const windowStart = new Date(Date.now() - WINDOW_MS);
  await prisma.passwordResetToken.deleteMany({ where: { userId, createdAt: { lt: windowStart } } });
  const recent = await prisma.passwordResetToken.findMany({
    where: { userId }, select: { createdAt: true, usedAt: true, expiresAt: true }, orderBy: { createdAt: 'desc' }, take: MAX_PER_WINDOW,
  });
  const now = Date.now();
  const last = recent.find((row) => !row.usedAt && row.expiresAt.getTime() > now);
  if (last && (recent.length >= MAX_PER_WINDOW || now - last.createdAt.getTime() < COOLDOWN_MS)) return null;

  await endPasswordResetTokens(userId);
  const token = randomBytes(32).toString('hex');
  await prisma.passwordResetToken.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
    },
  });
  return token;
}

export interface ConsumeResult {
  ok: boolean;
  userId: string | null;
  code: string | null;
  error: string | null;
}

/**
 * Validate and atomically mark a reset token as used. On success the token is
 * consumed exactly once, so a concurrent request cannot reuse it.
 */
export async function consumePasswordResetToken(token: string): Promise<ConsumeResult> {
  const tokenHash = hashToken(token);
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  if (!record) {
    return { ok: false, userId: null, code: 'INVALID_TOKEN', error: 'Invalid or expired token' };
  }
  if (record.usedAt) {
    return { ok: false, userId: null, code: 'TOKEN_USED', error: 'Token has already been used' };
  }
  if (record.expiresAt < new Date()) {
    return { ok: false, userId: null, code: 'TOKEN_EXPIRED', error: 'Token has expired' };
  }

  const claimed = await prisma.passwordResetToken.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (claimed.count === 0) {
    return { ok: false, userId: null, code: 'TOKEN_USED', error: 'Token has already been used' };
  }

  return { ok: true, userId: record.userId, code: null, error: null };
}
