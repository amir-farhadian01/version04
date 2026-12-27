import { createHash, randomUUID } from 'node:crypto';
import type { Prisma, User } from '@prisma/client';
import prisma from './db.js';
import { generateTokenPair, verifyRefreshToken } from './jwt.js';

/** As long as a refresh token lives; every use of the app starts it again. */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** More devices than anybody uses. Past it the one that was away longest is signed out. */
export const MAX_SESSIONS = 10;

const REPLAY_GRACE_MS = 60 * 1000;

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

/**
 * The person and session of a refresh token, or null when that session has ended.
 * A token that was replaced a while ago is in the hands of somebody else too: that session ends.
 */
export async function findSession(refreshToken: string) {
  const { userId, sid } = verifyRefreshToken(refreshToken);
  const tokenHash = hashToken(refreshToken);
  // A token from before sessions had an id is found by its hash.
  const session = await prisma.userSession.findFirst({
    where: { userId, expiresAt: { gt: new Date() }, ...(sid ? { id: sid } : { tokenHash }) },
    include: { user: true },
  });
  if (!session || session.tokenHash === tokenHash) return session;
  // Two requests at the same moment are no theft.
  await prisma.userSession.deleteMany({
    where: { id: session.id, lastUsedAt: { lt: new Date(Date.now() - REPLAY_GRACE_MS) } },
  });
  return null;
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

export async function isSessionLive(userId: string, sessionId: string): Promise<boolean> {
  return (await prisma.userSession.count({ where: { id: sessionId, userId, expiresAt: { gt: new Date() } } })) > 0;
}

export async function endSession(userId: string, sessionId: string): Promise<void> {
  await prisma.userSession.deleteMany({ where: { id: sessionId, userId } });
}

export async function endSessionOfToken(refreshToken: string): Promise<void> {
  const { userId, sid } = verifyRefreshToken(refreshToken);
  await prisma.userSession.deleteMany({ where: { userId, ...(sid ? { id: sid } : { tokenHash: hashToken(refreshToken) }) } });
}

/** Signs a person out everywhere. */
export async function endAllSessions(userId: string, db: Db = prisma): Promise<void> {
  await db.userSession.deleteMany({ where: { userId } });
}

/** Signs out every device but this one. False when this session has ended itself: then it may end nobody else's. */
export async function endOtherSessions(userId: string, sessionId: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    // Locked, so that two devices that do this at the same moment do not sign each other out.
    const live = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "user_sessions" WHERE "user_id" = ${userId} AND "expires_at" > NOW() AT TIME ZONE 'UTC' ORDER BY "id" FOR UPDATE`;
    if (!live.some((session) => session.id === sessionId)) return false;
    await tx.userSession.deleteMany({ where: { userId, id: { not: sessionId } } });
    return true;
  });
}
