import { createHash, randomUUID } from 'node:crypto';
import type { Prisma, User } from '@prisma/client';
import prisma from './db.js';
import { generateTokenPair, verifyRefreshToken } from './jwt.js';

/** As long as a refresh token lives; every use of the app starts it again. */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** More devices than anybody uses. Past it the one that was away longest is signed out. */
export const MAX_SESSIONS = 10;

type Db = Prisma.TransactionClient;
type SessionUser = Pick<User, 'id' | 'email' | 'role' | 'username'>;

/** Only the hash is stored: somebody who can read the database cannot sign in with it. */
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const expiry = () => new Date(Date.now() + SESSION_TTL_MS);
const issueTokens = (user: SessionUser, sid: string) =>
  generateTokenPair({ userId: user.id, email: user.email, role: user.role, username: user.username ?? undefined, sid });

/** Signs one device in. The other devices of this person stay signed in. */
export async function startSession(user: SessionUser, device: string | null) {
  const id = randomUUID();
  const tokens = issueTokens(user, id);
  await prisma.userSession.create({
    data: { id, userId: user.id, tokenHash: hashToken(tokens.refreshToken), device, expiresAt: expiry() },
  });
  await prisma.userSession.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } });
  const surplus = await prisma.userSession.findMany({
    where: { userId: user.id }, orderBy: { lastUsedAt: 'desc' }, skip: MAX_SESSIONS, select: { id: true },
  });
  if (surplus.length) await prisma.userSession.deleteMany({ where: { id: { in: surplus.map((s) => s.id) } } });
  return tokens;
}

/** The person and session of a refresh token, or null when that session has ended. */
export async function findSession(refreshToken: string) {
  const { userId } = verifyRefreshToken(refreshToken);
  return prisma.userSession.findFirst({
    where: { tokenHash: hashToken(refreshToken), userId, expiresAt: { gt: new Date() } },
    include: { user: true },
  });
}

/** New tokens for the same device. Null when the old token was used in the meantime or the session has ended. */
export async function renewSession(session: { id: string; user: SessionUser }, oldToken: string) {
  const tokens = issueTokens(session.user, session.id);
  const renewed = await prisma.userSession.updateMany({
    where: { id: session.id, tokenHash: hashToken(oldToken) },
    data: { tokenHash: hashToken(tokens.refreshToken), lastUsedAt: new Date(), expiresAt: expiry() },
  });
  return renewed.count === 1 ? tokens : null;
}

export async function endSession(userId: string, sessionId: string): Promise<void> {
  await prisma.userSession.deleteMany({ where: { id: sessionId, userId } });
}

export async function endSessionOfToken(refreshToken: string): Promise<void> {
  const { userId } = verifyRefreshToken(refreshToken);
  await prisma.userSession.deleteMany({ where: { tokenHash: hashToken(refreshToken), userId } });
}

/** Signs a person out everywhere, or everywhere but on the device with this session. */
export async function endAllSessions(userId: string, options: { except?: string } = {}, db: Db = prisma): Promise<void> {
  await db.userSession.deleteMany({ where: { userId, ...(options.except && { id: { not: options.except } }) } });
}
