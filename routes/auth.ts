import { Router, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import type { User } from '@prisma/client';
import { OAuth2Client } from 'google-auth-library';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import type { RegistrationResponseJSON, AuthenticationResponseJSON } from '@simplewebauthn/types';
import prisma from '../lib/db.js';
import { verifyAccessToken } from '../lib/jwt.js';
import { endAllSessions, endOtherSessions, endSession, endSessionOfToken, findSession, isSessionLive, renewSession, startSession, SESSION_TTL_MS } from '../lib/userSessions.js';
import { authenticate, AuthRequest } from '../lib/auth.middleware.js';
import { publish } from '../lib/bus.js';
import { authLimiter } from '../lib/rateLimiter.js';
import { blacklistToken, isTokenBlacklisted } from '../lib/tokenBlacklist.js';
import { EmailError } from '../lib/emailSender.js';
import { consumePasswordResetToken, endPasswordResetTokens } from '../lib/passwordReset.js';
import { isPasswordResetEmailReady, sendEmailChangedNotice, sendPasswordResetEmail } from '../lib/passwordResetEmail.js';
import { verifyAppleIdentityToken } from '../lib/appleIdentityToken.js';
import {
  normalizeUsername,
  isValidUsername,
  generateUsername,
  suggestUsername,
} from '../lib/username.js';
import { normalizeEmail } from '../lib/accountEmail.js';
import { normalizePhone, phoneSpellings } from '../lib/phone.js';

const router = Router();

function getRequestIp(req: Request): string | undefined {
  const x = req.headers['x-forwarded-for'];
  if (typeof x === 'string' && x) return x.split(',')[0]!.trim();
  if (Array.isArray(x) && x[0]) return x[0]!.split(',')[0]!.trim();
  return req.socket?.remoteAddress ?? (req as { ip?: string }).ip;
}

/** Short label from User-Agent (no new dependencies). */
function userAgentToShortLabel(ua: string | undefined): string | null {

  if (!ua?.trim()) return null;
  let os = '';
  if (/Windows NT 10\.0|Windows NT 11/i.test(ua)) os = 'Windows 10/11';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X ([\d._]+)/i.test(ua)) {
    const m = ua.match(/Mac OS X ([\d._]+)/i);
    os = m ? `macOS ${m[1].replace(/_/g, '.')}` : 'macOS';
  } else if (/Android ([\d.]+)/i.test(ua)) {
    const m = ua.match(/Android ([\d.]+)/i);
    os = m ? `Android ${m[1]}` : 'Android';
  } else if (/iPhone|iPad|iPod/.test(ua)) {
    const m = ua.match(/OS ([\d_]+)/i);
    const v = m ? m[1].replace(/_/g, '.') : '';
    if (/iPhone/.test(ua)) os = v ? `iPhone / iOS ${v}` : 'iPhone';
    else if (/iPad/.test(ua)) os = v ? `iPad / iOS ${v}` : 'iPad';
    else os = v ? `iOS ${v}` : 'iOS';
  } else if (/Linux/i.test(ua)) os = 'Linux';
  else os = 'Device';
  let browser = 'Browser';
  if (/Edg\//.test(ua)) browser = 'Edge';
  else if (/\bChrome\//.test(ua) && !/Edg|OPR\//.test(ua)) browser = 'Chrome';
  else if (/\bSafari\//.test(ua) && !/\bChrome\//.test(ua)) browser = 'Safari';
  else if (/\bFirefox\//.test(ua)) browser = 'Firefox';
  return `${os} / ${browser}`.slice(0, 200);
}

async function touchUserSessionOnAuth(req: Request, userId: string): Promise<void> {
  try {
    const ip = getRequestIp(req) ?? null;
    const lastDevice = userAgentToShortLabel(req.headers['user-agent'] as string | undefined);
    await prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: new Date(), lastSeenAt: new Date(), lastIp: ip, lastDevice },
    });
  } catch (e) {
    console.warn('touchUserSessionOnAuth failed', e);
  }
}

const googleClient = new OAuth2Client();
const rpName = 'Neighborly App';
const WEBAUTHN_CHALLENGE_TTL_MS = 5 * 60 * 1000;
const WEBAUTHN_CHALLENGE_LIMIT = 10_000;
type WebAuthnChallengePurpose = 'registration' | 'authentication';
interface WebAuthnChallengeRecord {
  userId: string;
  purpose: WebAuthnChallengePurpose;
  expiresAt: number;
}
const webAuthnChallenges = new Map<string, WebAuthnChallengeRecord>();

function rememberWebAuthnChallenge(challenge: string, userId: string, purpose: WebAuthnChallengePurpose): void {
  const now = Date.now();
  for (const [key, value] of webAuthnChallenges) {
    if (value.expiresAt <= now) webAuthnChallenges.delete(key);
  }
  while (webAuthnChallenges.size >= WEBAUTHN_CHALLENGE_LIMIT) {
    const oldest = webAuthnChallenges.keys().next().value as string | undefined;
    if (!oldest) break;
    webAuthnChallenges.delete(oldest);
  }
  webAuthnChallenges.set(challenge, { userId, purpose, expiresAt: now + WEBAUTHN_CHALLENGE_TTL_MS });
}

function consumeWebAuthnChallenge(
  challenge: string,
  purpose: WebAuthnChallengePurpose,
): WebAuthnChallengeRecord | null {
  const record = webAuthnChallenges.get(challenge);
  webAuthnChallenges.delete(challenge);
  if (!record || record.purpose !== purpose || record.expiresAt <= Date.now()) return null;
  return record;
}

// ─── Shared sign-in helpers ─────────────────────────────────────────────────
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD_LENGTH = 8;
/** Returns an error message when a new password is unacceptable, else null. */
function newPasswordProblem(value: unknown): string | null {
  if (typeof value !== 'string') return 'Password is required.';
  if (value.length < MIN_PASSWORD_LENGTH || value.length > MAX_PASSWORD_LENGTH) {
    return `Password must be ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} characters.`;
  }
  return null;
}
const MAX_PASSWORD_LENGTH = 128;
/** Hash of a random throwaway value, compared against when no account matches. */
let timingDummyHash: Promise<string> | null = null;
function dummyPasswordHash(): Promise<string> {
  timingDummyHash ??= bcrypt.hash(randomBytes(16).toString('hex'), 12);
  return timingDummyHash;
}
const INVALID_CREDENTIALS = { error: 'Email or password is incorrect.', code: 'INVALID_CREDENTIALS' } as const;

/** Comma-separated env list (e.g. web + iOS + Android client IDs). */
function envList(name: string): string[] {
  return (process.env[name] ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

function googleAudiences(): string[] {
  return [...new Set([...envList('GOOGLE_CLIENT_ID'), ...envList('GOOGLE_CLIENT_IDS')])];
}

function appleAudiences(): string[] {
  return [...new Set([...envList('APPLE_CLIENT_ID'), ...envList('APPLE_CLIENT_IDS')])];
}

async function findUserByEmail(rawEmail: string): Promise<User | null> {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return null;
  return (
    (await prisma.user.findUnique({ where: { normalizedEmail: normalizeEmail(email) } })) ??
    (await prisma.user.findUnique({ where: { email } })) ??
    (await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } }))
  );
}

/** Pick a free username, checking live users and the reserved history table. */
async function allocateUsername(firstName?: string | null, lastName?: string | null): Promise<string> {
  let candidate = generateUsername(firstName?.trim() || 'neighbor', lastName?.trim() || undefined);
  for (let attempt = 0; attempt < 10; attempt++) {
    const [taken, reserved] = await Promise.all([
      prisma.user.findUnique({ where: { normalizedUsername: candidate } }),
      prisma.usernameHistory.findUnique({ where: { username: candidate } }),
    ]);
    if (!taken && !reserved) return candidate;
    candidate = suggestUsername(candidate);
  }
  return `${candidate.slice(0, 22)}-${randomBytes(3).toString('hex')}`;
}

/** Somebody who has this phone number, however it was written when it was saved. */
function findUserByPhone(phone: string): Promise<User | null> {
  return prisma.user.findFirst({ where: { phone: { in: phoneSpellings(phone) } } });
}

function publicUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    firstName: user.firstName ?? null,
    lastName: user.lastName ?? null,
    username: user.username,
    role: user.role,
    companyId: user.companyId,
    avatarUrl: user.avatarUrl,
    onboardingCompletedAt: user.onboardingCompletedAt ?? null,
    onboardingCompleted: !!user.onboardingCompletedAt,
  };
}

function setRefreshCookie(res: Response, refreshToken: string) {
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESSION_TTL_MS,
  });
}

/** Issue access + refresh tokens and send the standard sign-in response. */
async function issueSession(req: Request, res: Response, user: User, status = 200) {
  if (user.status === 'suspended') {
    return res.status(403).json({ error: 'Account suspended', code: 'ACCOUNT_SUSPENDED' });
  }
  const tokens = await startSession(user, userAgentToShortLabel(req.headers['user-agent']));
  await touchUserSessionOnAuth(req, user.id);
  setRefreshCookie(res, tokens.refreshToken);
  return res.status(status).json({
    accessToken: tokens.accessToken,
    user: publicUser(user),
    needsOnboarding: !user.onboardingCompletedAt,
  });
}

/**
 * A new way to sign in needs the password first: an open session alone must not become a lasting key.
 * Answers and returns false when it is missing or wrong. An account without a password has none to ask for.
 */
async function confirmPassword(req: AuthRequest, res: Response): Promise<boolean> {
  const { currentPassword } = (req.body ?? {}) as { currentPassword?: unknown };
  const user = await prisma.user.findUnique({ where: { id: req.user!.userId }, select: { password: true } });
  if (!user?.password) return true;
  if (typeof currentPassword === 'string' && await bcrypt.compare(currentPassword, user.password)) return true;
  res.status(400).json({ error: 'Enter your current password', code: 'WRONG_PASSWORD' });
  return false;
}

class SocialSignInError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
  }
}

interface SocialIdentity {
  provider: 'google' | 'apple';
  subject: string;
  email?: string;
  emailVerified: boolean;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  avatarUrl?: string;
}

/**
 * Resolve a verified Google/Apple identity to a Neighborly account:
 * 1. an account already linked to this provider subject;
 * 2. an existing account with the same email is refused (409), never auto-linked;
 * 3. otherwise a new customer account with a generated username.
 */
async function findOrCreateSocialUser(req: Request, identity: SocialIdentity): Promise<{ user: User; created: boolean }> {
  const { provider, subject } = identity;
  const linkedWhere = provider === 'google' ? { googleId: subject } : { appleId: subject };
  const linked = await prisma.user.findUnique({ where: linkedWhere });
  if (linked) return { user: linked, created: false };

  const email = identity.email?.trim().toLowerCase();
  if (email && !identity.emailVerified) {
    throw new SocialSignInError(401, 'EMAIL_NOT_VERIFIED', `Your ${provider === 'google' ? 'Google' : 'Apple'} email is not verified.`);
  }

  if (email) {
    const existing = await findUserByEmail(email);
    if (existing) {
      const currentLink = provider === 'google' ? existing.googleId : existing.appleId;
      if (currentLink && currentLink !== subject) {
        throw new SocialSignInError(409, 'PROVIDER_ALREADY_LINKED', 'This email is already linked to a different account. Sign in with your password instead.');
      }
      // Neither a password sign-up nor an email change proves the account owns this
      // address, so linking here would let whoever claimed it first keep access.
      // The owner signs in the usual way and connects the provider in settings.
      if (existing.password) {
        throw new SocialSignInError(409, 'PASSWORD_ACCOUNT_EXISTS', 'An account with this email already exists. Sign in with your password, then connect your provider in settings.');
      }
      throw new SocialSignInError(409, 'ACCOUNT_EXISTS', 'An account with this email already exists. Sign in the way you did before, then connect this provider in settings.');
    }
  }

  const placeholderEmail = `${provider}_${subject}@neighborly.local`;
  const accountEmail = email ?? placeholderEmail;
  const displayName =
    identity.displayName?.trim() ||
    [identity.firstName, identity.lastName].filter(Boolean).join(' ').trim() ||
    (email ? email.split('@')[0] : `Neighbor ${subject.slice(0, 6)}`);
  const nameParts = displayName.split(/\s+/);
  const firstName = identity.firstName?.trim() || nameParts[0] || null;
  const lastName = identity.lastName?.trim() || nameParts.slice(1).join(' ') || null;
  const username = await allocateUsername(firstName, lastName);

  const user = await prisma.user.create({
    data: {
      email: accountEmail,
      normalizedEmail: email ? normalizeEmail(email) : placeholderEmail,
      displayName,
      firstName,
      lastName,
      username,
      normalizedUsername: username,
      avatarUrl: identity.avatarUrl ?? null,
      ...linkedWhere,
      role: 'customer',
      isVerified: identity.emailVerified,
      registrationIp: getRequestIp(req) ?? null,
    },
  });
  await prisma.usernameHistory.create({ data: { userId: user.id, username, isActive: true } });
  await publish('user.registered', { userId: user.id, email: user.email, role: user.role, provider });
  return { user, created: true };
}

function isUniqueViolation(err: unknown): boolean {
  return !!err && typeof err === 'object' && (err as { code?: string }).code === 'P2002';
}

// ─── Update Profile ─────────────────────────────────────────────────────────
router.post('/update-profile', authenticate, async (req: AuthRequest, res: Response) => {
  const { displayName } = req.body as { displayName?: string };
  if (!displayName || displayName.trim().length < 2) {
    return res.status(400).json({ error: 'Display name must be at least 2 characters' });
  }

  try {
    const user = await prisma.user.update({
      where: { id: req.user!.userId },
      data: { displayName: displayName.trim() },
    });

    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        phone: user.phone,
        role: user.role,
        companyId: user.companyId,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// ─── Register ────────────────────────────────────────────────────────────────
router.post('/register', authLimiter, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const str = (key: string) => (typeof body[key] === 'string' ? (body[key] as string).trim() : '');
  const email = str('email').toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const firstName = str('firstName');
  const lastName = str('lastName');
  const phoneText = str('phone');
  const phone = phoneText ? normalizePhone(phoneText) : null;
  const username = str('username');
  const displayName = str('displayName') || [firstName, lastName].filter(Boolean).join(' ');

  if (!email || !password || !displayName) {
    return res.status(400).json({ error: 'Missing required fields', code: 'MISSING_FIELDS' });
  }
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return res.status(400).json({ error: 'Enter a valid email address.', code: 'INVALID_EMAIL' });
  }
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    return res.status(400).json({ error: `Password must be ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} characters.`, code: 'WEAK_PASSWORD' });
  }

  if (phoneText && !phone) {
    return res.status(400).json({ error: 'Enter a valid phone number, or leave it empty.', code: 'INVALID_PHONE' });
  }

  try {
    if (await findUserByEmail(email)) {
      return res.status(409).json({ error: 'An account with this email already exists. Try signing in.', code: 'EMAIL_TAKEN' });
    }
    if (phone) {
      if (await findUserByPhone(phone)) return res.status(409).json({ error: 'Phone number already registered', code: 'PHONE_TAKEN' });
    }

    let chosenUsername: string;
    if (username) {
      chosenUsername = normalizeUsername(username);
      if (!isValidUsername(chosenUsername)) {
        return res.status(400).json({ error: 'Invalid username format. Use 3-30 characters, letters/numbers/dashes only.', code: 'INVALID_USERNAME' });
      }
      const existingUserByUsername = await prisma.user.findUnique({ where: { normalizedUsername: chosenUsername } });
      const existingHistory = await prisma.usernameHistory.findUnique({ where: { username: chosenUsername } });
      if (existingUserByUsername || existingHistory) {
        return res.status(409).json({ error: 'Username already taken', code: 'USERNAME_TAKEN' });
      }
    } else {
      chosenUsername = await allocateUsername(
        firstName || displayName.split(' ')[0],
        lastName || displayName.split(' ').slice(1).join(' ') || undefined,
      );
    }

    // Display names are not identities: two neighbours may share a name. The
    // legacy unique `normalizedDisplayName` is only kept when it is still free.
    const normalizedDisplayName = displayName.toLowerCase();
    const displayNameFree = !(await prisma.user.findUnique({ where: { normalizedDisplayName } }));

    const hashed = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        email,
        normalizedEmail: normalizeEmail(email),
        password: hashed,
        displayName,
        normalizedDisplayName: displayNameFree ? normalizedDisplayName : null,
        username: chosenUsername,
        normalizedUsername: chosenUsername,
        firstName: firstName || null,
        lastName: lastName || null,
        phone,
        role: 'customer',
        isVerified: false,
        registrationIp: getRequestIp(req) ?? null,
      },
    });

    await prisma.usernameHistory.create({
      data: { userId: user.id, username: chosenUsername, isActive: true },
    });
    await publish('user.registered', { userId: user.id, email: user.email, role: user.role, provider: 'email' });

    return await issueSession(req, res, user, 201);
  } catch (err: unknown) {
    if (isUniqueViolation(err)) {
      return res.status(409).json({ error: 'An account with these details already exists.', code: 'ACCOUNT_EXISTS' });
    }
    console.error('Register error:', (err as Error)?.message);
    res.status(500).json({ error: 'Could not create your account. Please try again.', code: 'REGISTER_FAILED' });
  }
});

// ─── Login ───────────────────────────────────────────────────────────────────
router.post('/login', authLimiter, async (req: Request, res: Response) => {
  const { login, password } = (req.body ?? {}) as { login?: unknown; password?: unknown };
  if (typeof login !== 'string' || typeof password !== 'string' || !login.trim() || !password) {
    return res.status(400).json({ error: 'Missing credentials', code: 'MISSING_CREDENTIALS' });
  }

  try {
    // `login` can be an email, a username, a legacy display name, or a phone number.
    const identifier = login.trim();
    let user: User | null = null;
    if (identifier.includes('@')) {
      user = await findUserByEmail(identifier);
    } else {
      const lowered = identifier.toLowerCase();
      user =
        (await prisma.user.findUnique({ where: { normalizedUsername: normalizeUsername(lowered) } })) ??
        (await prisma.user.findUnique({ where: { normalizedDisplayName: lowered } })) ??
        (await findUserByPhone(identifier));
    }

    // One generic answer for unknown accounts, social-only accounts and wrong
    // passwords, so the endpoint cannot be used to discover who is registered.
    // Always pay for one bcrypt compare so response time does not reveal which accounts exist.
    const valid = await bcrypt.compare(password, user?.password ?? (await dummyPasswordHash()));
    if (!user || !user.password || !valid) return res.status(401).json(INVALID_CREDENTIALS);

    return await issueSession(req, res, user);
  } catch (err: unknown) {
    console.error('Login error:', (err as Error)?.message);
    res.status(500).json({ error: 'Sign-in failed. Please try again.', code: 'LOGIN_FAILED' });
  }
});

// ─── Forgot / Reset Password ────────────────────────────────────────────────
router.post('/forgot-password', authLimiter, async (req: Request, res: Response) => {
  const { email } = (req.body ?? {}) as { email?: unknown };
  if (typeof email !== 'string' || !email.trim()) return res.status(400).json({ error: 'Email is required' });

  // Checked before the account lookup, so this answer is the same for every address.
  if (!isPasswordResetEmailReady()) {
    return res.status(503).json({
      error: 'Password reset emails are unavailable right now. Please try again later.',
      code: 'EMAIL_NOT_CONFIGURED',
    });
  }

  try {
    const user = await findUserByEmail(email);

    // Always return the same generic response to prevent email enumeration. The
    // send is not awaited, so neither its result nor its timing reveals whether
    // the account exists. sendEmail records provider failures in the logs and
    // the email_failures_total metric.
    if (user?.password) {
      sendPasswordResetEmail(user).catch((err: unknown) => {
        if (!(err instanceof EmailError)) console.error('[auth] Password reset could not be prepared');
      });
    }

    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

router.post('/reset-password', authLimiter, async (req: Request, res: Response) => {
  const { token, newPassword } = req.body as { token?: unknown; newPassword?: unknown };
  if (typeof token !== 'string' || !token) return res.status(400).json({ error: 'Token and newPassword are required' });
  const problem = newPasswordProblem(newPassword);
  if (problem) return res.status(400).json({ error: problem, code: 'WEAK_PASSWORD' });

  try {
    const result = await consumePasswordResetToken(token);
    if (!result.ok || !result.userId) {
      return res.status(400).json({
        error: result.error ?? 'Invalid or expired token',
        code: result.code ?? 'INVALID_TOKEN',
      });
    }

    const hashed = await bcrypt.hash(newPassword as string, 12);
    const { userId } = result;
    await prisma.$transaction(async (tx) => {
      // Somebody who got in may have left a passkey or their own Google or Apple account behind.
      await tx.user.update({ where: { id: userId }, data: { password: hashed, googleId: null, appleId: null } });
      await tx.webAuthnCredential.deleteMany({ where: { userId } });
      await endAllSessions(userId, tx);
    });

    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// ─── Sign-in providers (public config for clients) ───────────────────────────
// Client IDs are public identifiers, not secrets. Clients use this to decide
// which buttons to show without a rebuild when keys are added later.
router.get('/providers', (_req: Request, res: Response) => {
  const google = googleAudiences();
  const apple = appleAudiences();
  const googleWebClientId = process.env.GOOGLE_WEB_CLIENT_ID?.trim() || google[0] || null;
  const appleWebClientId = process.env.APPLE_WEB_CLIENT_ID?.trim() || null;
  const appleRedirectUri = process.env.APPLE_WEB_REDIRECT_URI?.trim() || null;
  res.json({
    email: { enabled: true },
    google: { enabled: google.length > 0 && !!googleWebClientId, clientId: googleWebClientId },
    apple: {
      enabled: apple.length > 0 && !!appleWebClientId && !!appleRedirectUri && apple.includes(appleWebClientId),
      nativeEnabled: apple.length > 0,
      clientId: appleWebClientId,
      redirectUri: appleRedirectUri,
    },
  });
});

// ─── Apple Sign-In ────────────────────────────────────────────────────────────
router.post('/apple', authLimiter, async (req: Request, res: Response) => {
  const { identityToken, fullName } = (req.body ?? {}) as {
    identityToken?: unknown;
    fullName?: { givenName?: unknown; familyName?: unknown };
  };

  if (typeof identityToken !== 'string' || !identityToken) {
    return res.status(400).json({ error: 'identityToken is required', code: 'MISSING_IDENTITY_TOKEN' });
  }

  const audiences = appleAudiences();
  if (audiences.length === 0) {
    return res.status(503).json({ error: 'Apple sign-in is not configured yet', code: 'APPLE_AUTH_NOT_CONFIGURED' });
  }

  let payload: Awaited<ReturnType<typeof verifyAppleIdentityToken>>;
  try {
    payload = await verifyAppleIdentityToken(identityToken, audiences);
  } catch (err: unknown) {
    console.error('Apple auth error:', (err as Error)?.message);
    return res.status(401).json({ error: 'Apple sign-in failed', code: 'APPLE_AUTH_FAILED' });
  }

  // Apple only sends the name on the very first authorization, from the client.
  const givenName = typeof fullName?.givenName === 'string' ? fullName.givenName.trim().slice(0, 80) : undefined;
  const familyName = typeof fullName?.familyName === 'string' ? fullName.familyName.trim().slice(0, 80) : undefined;

  try {
    const { user, created } = await findOrCreateSocialUser(req, {
      provider: 'apple',
      subject: payload.sub,
      email: payload.email,
      // Apple-issued addresses (including private relay) are verified by Apple.
      emailVerified: payload.email_verified === 'true' || payload.email_verified === true,
      firstName: givenName || undefined,
      lastName: familyName || undefined,
    });
    return await issueSession(req, res, user, created ? 201 : 200);
  } catch (err: unknown) {
    if (err instanceof SocialSignInError) {
      return res.status(err.status).json({ error: err.message, code: err.code === 'EMAIL_NOT_VERIFIED' ? 'APPLE_EMAIL_NOT_VERIFIED' : err.code });
    }
    if (isUniqueViolation(err)) {
      return res.status(409).json({ error: 'This Apple account conflicts with an existing account.', code: 'ACCOUNT_EXISTS' });
    }
    console.error('Apple auth error:', (err as Error)?.message);
    res.status(500).json({ error: 'Apple sign-in failed', code: 'APPLE_AUTH_FAILED' });
  }
});

// ─── Onboarding Completion ────────────────────────────────────────────────────
router.post('/onboarding', authenticate, async (req: AuthRequest, res: Response) => {
  const { interests, latitude, longitude, address, avatarUrl } = req.body as {
    interests?: string[];
    latitude?: number;
    longitude?: number;
    address?: string;
    avatarUrl?: string;
  };

  if (!interests || !Array.isArray(interests) || interests.length < 3) {
    return res.status(400).json({ error: 'Please select at least 3 interests', code: 'MIN_INTERESTS' });
  }

  try {
    const updateData: Record<string, unknown> = {
      onboardingInterests: interests,
      onboardingCompletedAt: new Date(),
    };
    if (latitude !== undefined && longitude !== undefined) {
      updateData.locationLat = latitude;
      updateData.locationLng = longitude;
    }
    if (address) {
      updateData.address = address;
      updateData.location = address;
    }
    if (avatarUrl) updateData.avatarUrl = avatarUrl;

    const user = await prisma.user.update({
      where: { id: req.user!.userId },
      data: updateData,
      select: {
        id: true, email: true, displayName: true, username: true,
        role: true, companyId: true, avatarUrl: true,
        onboardingCompletedAt: true, onboardingInterests: true, location: true,
      },
    });

    // Create default address if provided
    if (address && latitude !== undefined && longitude !== undefined) {
      await prisma.userAddress.upsert({
        where: { id: `${req.user!.userId}_home` },
        create: {
          id: `${req.user!.userId}_home`,
          userId: req.user!.userId,
          label: 'home', street: address, city: '', province: '', postalCode: '', country: 'CA',
          latitude, longitude, categoryTags: interests, isDefault: true,
        },
        update: { street: address, latitude, longitude, categoryTags: interests },
      });
    }

    await publish('user.onboarding.completed', { userId: user.id, interests });
    res.json({ data: user });
  } catch (err: any) {
    console.error('Onboarding error:', err);
    res.status(500).json({ error: 'Onboarding failed', code: 'ONBOARDING_FAILED' });
  }
});

// ─── Google Sign-In ───────────────────────────────────────────────────────────
// Accepts an ID token (Google Identity Services / google_sign_in) or an OAuth
// access token. Both are checked against our own client IDs, so a token minted
// for another app can never sign anyone in here.
router.post('/google', authLimiter, async (req: Request, res: Response) => {
  const { idToken, accessToken } = (req.body ?? {}) as { idToken?: unknown; accessToken?: unknown };
  if ((typeof idToken !== 'string' || !idToken) && (typeof accessToken !== 'string' || !accessToken)) {
    return res.status(400).json({ error: 'Google idToken or accessToken is required', code: 'MISSING_GOOGLE_TOKEN' });
  }

  const audiences = googleAudiences();
  if (audiences.length === 0) {
    return res.status(503).json({ error: 'Google sign-in is not configured yet', code: 'GOOGLE_AUTH_NOT_CONFIGURED' });
  }

  let identity: SocialIdentity;
  try {
    if (typeof idToken === 'string' && idToken) {
      const ticket = await googleClient.verifyIdToken({ idToken, audience: audiences });
      const payload = ticket.getPayload();
      if (!payload?.sub || !payload.email) throw new Error('Google token has no subject or email');
      identity = {
        provider: 'google',
        subject: payload.sub,
        email: payload.email,
        emailVerified: payload.email_verified === true,
        firstName: payload.given_name,
        lastName: payload.family_name,
        displayName: payload.name,
        avatarUrl: payload.picture,
      };
    } else {
      const tokenInfoRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken as string)}`,
      );
      if (!tokenInfoRes.ok) throw new Error('Google access token rejected');
      const info = (await tokenInfoRes.json()) as Record<string, unknown>;
      const issuedTo = [info.aud, info.azp].filter((v): v is string => typeof v === 'string');
      if (!issuedTo.some((id) => audiences.includes(id))) throw new Error('Google access token was issued to another app');
      if (typeof info.sub !== 'string' || typeof info.email !== 'string') throw new Error('Google token has no subject or email');
      const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken as string}` },
      });
      const profile = profileRes.ok ? ((await profileRes.json()) as Record<string, unknown>) : {};
      identity = {
        provider: 'google',
        subject: info.sub,
        email: info.email,
        emailVerified: info.email_verified === true || info.email_verified === 'true',
        firstName: typeof profile.given_name === 'string' ? profile.given_name : undefined,
        lastName: typeof profile.family_name === 'string' ? profile.family_name : undefined,
        displayName: typeof profile.name === 'string' ? profile.name : undefined,
        avatarUrl: typeof profile.picture === 'string' ? profile.picture : undefined,
      };
    }
  } catch (err: unknown) {
    console.error('Google auth error:', (err as Error)?.message);
    return res.status(401).json({ error: 'Google authentication failed', code: 'GOOGLE_AUTH_FAILED' });
  }

  try {
    const { user, created } = await findOrCreateSocialUser(req, identity);
    return await issueSession(req, res, user, created ? 201 : 200);
  } catch (err: unknown) {
    if (err instanceof SocialSignInError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    if (isUniqueViolation(err)) {
      return res.status(409).json({ error: 'This Google account conflicts with an existing account.', code: 'ACCOUNT_EXISTS' });
    }
    console.error('Google auth error:', (err as Error)?.message);
    res.status(500).json({ error: 'Google authentication failed', code: 'GOOGLE_AUTH_FAILED' });
  }
});

// POST /api/auth/google/link — link Google to the logged-in account (id_token from GSI / OAuth)
router.post('/google/link', authLimiter, authenticate, async (req: AuthRequest, res: Response) => {
  const { idToken } = req.body as { idToken?: string };
  if (!idToken) return res.status(400).json({ error: 'idToken is required' });
  const audiences = googleAudiences();
  if (audiences.length === 0) {
    return res.status(503).json({ error: 'Google sign-in is not configured yet', code: 'GOOGLE_AUTH_NOT_CONFIGURED' });
  }
  try {
    if (!(await confirmPassword(req, res))) return;
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: audiences,
    });
    const payload = ticket.getPayload();
    if (!payload?.sub) return res.status(400).json({ error: 'Invalid Google id_token' });
    const sub = payload.sub;
    const other = await prisma.user.findFirst({
      where: { googleId: sub, NOT: { id: req.user!.userId } },
    });
    if (other) {
      return res.status(409).json({ error: 'This Google account is already linked to another Neighborly account' });
    }
    const email = payload.email;
    if (email) {
      const sameEmail = await prisma.user.findFirst({
        where: { email, NOT: { id: req.user!.userId } },
      });
      if (sameEmail) {
        return res.status(409).json({ error: 'A different account already uses this Google email' });
      }
    }
    await prisma.user.update({
      where: { id: req.user!.userId },
      data: { googleId: sub },
    });
    res.json({ success: true, googleLinked: true });
  } catch (err: any) {
    res.status(400).json({ error: 'Google link failed' });
  }
});

// ─── Refresh Token ────────────────────────────────────────────────────────────
router.post('/refresh', authLimiter, async (req: Request, res: Response) => {
  const token = req.cookies?.refreshToken;
  if (!token) return res.status(401).json({ error: 'No refresh token' });

  try {
    const session = await findSession(token);
    if (!session) return res.status(401).json({ error: 'Invalid refresh token' });
    if (session.user.status === 'suspended') return res.status(403).json({ error: 'Account suspended', code: 'ACCOUNT_SUSPENDED' });
    // Rotate: the old refresh token stops working as soon as a new one is issued.
    const tokens = await renewSession(session, token);
    if (!tokens) return res.status(401).json({ error: 'Invalid refresh token' });
    await touchUserSessionOnAuth(req, session.userId);
    setRefreshCookie(res, tokens.refreshToken);
    res.json({ accessToken: tokens.accessToken });
  } catch {
    res.status(401).json({ error: 'Invalid or expired refresh token' });
  }
});

// ─── Logout ──────────────────────────────────────────────────────────────────
// Works without a valid access token too: a session that is left open for more
// than 15 minutes must still end here, not only in the browser.
router.post('/logout', async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (token && !(await isTokenBlacklisted(token))) {
      let live: { userId: string; sid?: string } | null = null;
      try {
        live = verifyAccessToken(token);
      } catch {
        // Expired: the refresh cookie below still ends the session.
      }
      if (live) {
        // Blacklist for 15 minutes (matching ACCESS_EXPIRY)
        await blacklistToken(token, 15 * 60);
        if (live.sid) await endSession(live.userId, live.sid);
      }
    }

    // Another website can post here, but then the browser leaves the cookie out: nothing to clear.
    const refreshToken = req.cookies?.refreshToken;
    if (typeof refreshToken === 'string' && refreshToken) {
      try {
        await endSessionOfToken(refreshToken);
      } catch {
        // Not a session (any more).
      }
      res.clearCookie('refreshToken');
    }
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Logout failed' });
  }
});

// ─── Sign out everywhere else ────────────────────────────────────────────────
router.post('/logout-others', authenticate, async (req: AuthRequest, res: Response) => {
  const { userId, sid } = req.user!;
  try {
    // Also for a token from before sessions had an id: the app renews it on a 401 and asks again.
    if (!sid || !(await endOtherSessions(userId, sid))) return res.status(401).json({ error: 'Session has to be renewed' });
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// ─── Get Me ───────────────────────────────────────────────────────────────────
router.get('/me', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: {
        id: true, email: true, firstName: true, lastName: true, displayName: true, username: true,
        role: true, status: true,
        companyId: true, isVerified: true, avatarUrl: true, bio: true, location: true, phone: true, address: true,
        mfaEnabled: true, createdAt: true, googleId: true, accountPreferences: true,
        onboardingCompletedAt: true, password: true,
      },
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    const { googleId, password, ...rest } = user;
    res.json({ ...rest, googleLinked: !!googleId, hasPassword: !!password });
  } catch (err: any) {
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// ─── Update Profile (avatar, bio, displayName, address) ─────────────────────
router.put('/me', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { displayName, bio, address, avatarUrl } = req.body as {
      displayName?: string;
      bio?: string;
      address?: string;
      avatarUrl?: string;
    };
    const data: Record<string, unknown> = {};
    if (displayName !== undefined) {
      if (displayName.trim().length < 2) {
        return res.status(400).json({ error: 'Display name must be at least 2 characters' });
      }
      data.displayName = displayName.trim();
      const [firstName, ...rest] = displayName.trim().split(/\s+/);
      data.firstName = firstName;
      data.lastName = rest.join(' ') || null;
      // Two neighbours may share a name; only the first one keeps the legacy unique field.
      const normalizedDisplayName = displayName.trim().toLowerCase();
      const holder = await prisma.user.findUnique({ where: { normalizedDisplayName }, select: { id: true } });
      data.normalizedDisplayName = !holder || holder.id === req.user!.userId ? normalizedDisplayName : null;
    }
    if (bio !== undefined) data.bio = bio;
    if (address !== undefined) data.address = address;
    if (avatarUrl !== undefined) data.avatarUrl = avatarUrl;

    const user = await prisma.user.update({
      where: { id: req.user!.userId },
      data,
      select: {
        id: true, email: true, displayName: true, role: true, phone: true,
        avatarUrl: true, bio: true, address: true, isVerified: true,
        mfaEnabled: true, companyId: true,
      },
    });
    res.json(user);
  } catch (err: any) {
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// ─── Update Phone ────────────────────────────────────────────────────────────
router.put('/me/phone', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { phone: text } = (req.body ?? {}) as { phone?: unknown };
    // An empty text takes the number off the account.
    const phone = typeof text === 'string' && text.trim() ? normalizePhone(text) : null;
    if (typeof text !== 'string' || (text.trim() && !phone)) {
      return res.status(400).json({ error: 'Enter a valid phone number.', code: 'INVALID_PHONE' });
    }
    if (phone) {
      const existing = await prisma.user.findFirst({ where: { phone: { in: phoneSpellings(phone) }, NOT: { id: req.user!.userId } } });
      if (existing) return res.status(409).json({ error: 'Phone number already in use', code: 'PHONE_TAKEN' });
    }
    const user = await prisma.user.update({
      where: { id: req.user!.userId },
      data: { phone },
      select: { phone: true },
    });
    res.json(user);
  } catch (err: any) {
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// ─── Update Email ────────────────────────────────────────────────────────────
router.put('/me/email', authLimiter, authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { email, currentPassword } = req.body as { email?: unknown; currentPassword?: unknown };
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Valid email is required' });
    }
    const newEmail = email.trim().toLowerCase();
    const normalizedEmail = normalizeEmail(newEmail);
    const existing = await prisma.user.findUnique({ where: { email: newEmail } });
    if (existing && existing.id !== req.user!.userId) {
      return res.status(409).json({ error: 'Email already in use' });
    }
    const existingByNormalized = await prisma.user.findUnique({ where: { normalizedEmail } });
    if (existingByNormalized && existingByNormalized.id !== req.user!.userId) {
      return res.status(409).json({ error: 'Email already in use' });
    }
    // It is their address already, in the same or another spelling.
    if (existing) return res.json({ email: newEmail });

    // Whoever has the address can reset the password, so changing it asks for the password too.
    const account = await prisma.user.findUnique({ where: { id: req.user!.userId }, select: { email: true, password: true } });
    if (!account) return res.status(404).json({ error: 'User not found' });
    if (!account.password) {
      return res.status(400).json({ error: 'You sign in with Google or Apple, so the email cannot be changed here.', code: 'NO_PASSWORD' });
    }
    if (typeof currentPassword !== 'string' || !(await bcrypt.compare(currentPassword, account.password))) {
      return res.status(400).json({ error: 'Current password is incorrect', code: 'WRONG_PASSWORD' });
    }

    const user = await prisma.$transaction(async (tx) => {
      await endPasswordResetTokens(req.user!.userId, tx);
      return tx.user.update({
        where: { id: req.user!.userId },
        // A new address is unproven until it is verified again.
        data: { email: newEmail, normalizedEmail, isVerified: false },
        select: { email: true },
      });
    });
    sendEmailChangedNotice(account.email).catch(() => {
      // sendEmail has already recorded the failure.
    });
    res.json(user);

  } catch (err: any) {
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// ─── Change Password ─────────────────────────────────────────────────────────
router.put('/me/password', authLimiter, authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };
    if (typeof currentPassword !== 'string' || !currentPassword) {
      return res.status(400).json({ error: 'currentPassword and newPassword are required' });
    }
    const problem = newPasswordProblem(newPassword);
    if (problem) return res.status(400).json({ error: problem, code: 'WEAK_PASSWORD' });
    const user = await prisma.user.findUnique({ where: { id: req.user!.userId } });
    if (!user || !user.password) {
      return res.status(400).json({ error: 'Cannot change password for OAuth-only accounts' });
    }
    const valid = await bcrypt.compare(currentPassword, user.password);
    if (!valid) {
      // Not 401: that means an ended session, and the app would sign the person out.
      return res.status(400).json({ error: 'Current password is incorrect', code: 'WRONG_PASSWORD' });
    }
    const hashed = await bcrypt.hash(newPassword as string, 12);
    const updated = await prisma.$transaction(async (tx) => {
      await endPasswordResetTokens(user.id, tx);
      await tx.webAuthnCredential.deleteMany({ where: { userId: user.id } });
      await endAllSessions(user.id, tx);
      return tx.user.update({ where: { id: user.id }, data: { password: hashed } });
    });
    // Every device is signed out; this one goes on with a new session.
    return await issueSession(req, res, updated);
  } catch (err: any) {
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// ─── Toggle 2FA / MFA ────────────────────────────────────────────────────────
router.put('/me/mfa', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { enabled } = req.body as { enabled?: boolean };
    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'enabled (boolean) is required' });
    }
    const user = await prisma.user.update({
      where: { id: req.user!.userId },
      data: { mfaEnabled: enabled },
      select: { mfaEnabled: true },
    });
    res.json(user);
  } catch (err: any) {
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// ─── WebAuthn Registration Options ───────────────────────────────────────────
router.post('/register-options', authLimiter, authenticate, async (req: AuthRequest, res: Response) => {
  const rpID = (req as any).rpID;

  try {
    if (!(await confirmPassword(req, res))) return;
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: { id: true, email: true },
    });
    if (!user) return res.status(401).json({ error: 'Account not found' });
    const credentials = await prisma.webAuthnCredential.findMany({ where: { userId: user.id } });

    const options = await generateRegistrationOptions({
      rpName, rpID,
      userID: Buffer.from(user.id),
      userName: user.email,
      attestationType: 'none',
      excludeCredentials: credentials.map((c) => ({
        id: c.credentialID,
        type: 'public-key' as const,
      })),
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' },
    });

    rememberWebAuthnChallenge(options.challenge, user.id, 'registration');
    res.cookie('registrationChallenge', options.challenge, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: WEBAUTHN_CHALLENGE_TTL_MS,
    });
    res.json(options);
  } catch (err: any) {
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// ─── WebAuthn Verify Registration ─────────────────────────────────────────────
router.post('/verify-registration', authenticate, async (req: AuthRequest, res: Response) => {
  const { body } = req.body;
  const expectedChallenge = req.cookies.registrationChallenge;
  const rpID = (req as any).rpID;
  const origin = (req as any).origin;

  if (!body || !expectedChallenge)
    return res.status(400).json({ error: 'Missing data or challenge' });

  res.clearCookie('registrationChallenge', { sameSite: 'lax', secure: process.env.NODE_ENV === 'production' });
  // A new password or a sign-out in the meantime also ends this.
  const { userId, sid } = req.user!;
  if (!sid || !(await isSessionLive(userId, sid))) return res.status(401).json({ error: 'Session has to be renewed' });
  const challenge = consumeWebAuthnChallenge(expectedChallenge, 'registration');
  if (!challenge || challenge.userId !== req.user!.userId) {
    return res.status(400).json({ error: 'Invalid or expired registration challenge', code: 'INVALID_CHALLENGE' });
  }

  try {
    const verification = await verifyRegistrationResponse({
      response: body as RegistrationResponseJSON,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
    });

    if (verification.verified && verification.registrationInfo) {
      const { credential } = verification.registrationInfo;
      await prisma.webAuthnCredential.create({
        data: {
          userId: challenge.userId,
          credentialID: Buffer.from(credential.id).toString('base64'),
          credentialPublicKey: Buffer.from(credential.publicKey).toString('base64'),
          counter: BigInt(credential.counter),
          transports: JSON.stringify(body.response.transports || []),
        },
      });
      res.json({ verified: true });
    } else {
      res.status(400).json({ verified: false });
    }
  } catch {
    res.status(400).json({ verified: false });
  }
});

// ─── WebAuthn Login Options ───────────────────────────────────────────────────
router.post('/login-options', authLimiter, async (req: Request, res: Response) => {
  const { email } = req.body;
  const rpID = (req as any).rpID;
  if (!email) return res.status(400).json({ error: 'Missing email' });

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const credentials = await prisma.webAuthnCredential.findMany({ where: { userId: user.id } });
    if (!credentials.length) return res.status(400).json({ error: 'No credentials registered' });

    const options = await generateAuthenticationOptions({
      rpID,
      allowCredentials: credentials.map((c) => ({
        id: c.credentialID,
        type: 'public-key' as const,
        transports: c.transports ? JSON.parse(c.transports) : [],
      })),
      userVerification: 'preferred',
    });

    rememberWebAuthnChallenge(options.challenge, user.id, 'authentication');
    res.cookie('authenticationChallenge', options.challenge, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: WEBAUTHN_CHALLENGE_TTL_MS,
    });
    res.json(options);
  } catch (err: any) {
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// ─── WebAuthn Verify Login ────────────────────────────────────────────────────
router.post('/verify-login', authLimiter, async (req: Request, res: Response) => {
  const { body } = req.body;
  const expectedChallenge = req.cookies.authenticationChallenge;
  const rpID = (req as any).rpID;
  const origin = (req as any).origin;

  if (!body || !expectedChallenge)
    return res.status(400).json({ error: 'Missing data or challenge' });

  res.clearCookie('authenticationChallenge', { sameSite: 'lax', secure: process.env.NODE_ENV === 'production' });
  const challenge = consumeWebAuthnChallenge(expectedChallenge, 'authentication');
  if (!challenge) {
    return res.status(400).json({ error: 'Invalid or expired authentication challenge', code: 'INVALID_CHALLENGE' });
  }

  try {
    const credential = await prisma.webAuthnCredential.findUnique({
      where: { credentialID: body.id },
    });
    if (!credential) return res.status(400).json({ error: 'Credential not found' });
    if (credential.userId !== challenge.userId) {
      return res.status(401).json({ error: 'Credential does not belong to this account', code: 'CREDENTIAL_OWNER_MISMATCH' });
    }

    const verification = await verifyAuthenticationResponse({
      response: body as AuthenticationResponseJSON,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: {
        id: credential.credentialID,
        publicKey: Buffer.from(credential.credentialPublicKey, 'base64'),
        counter: Number(credential.counter),
      },
    });

    if (verification.verified) {
      await prisma.webAuthnCredential.update({
        where: { id: credential.id },
        data: { counter: BigInt(verification.authenticationInfo.newCounter) },
      });

      const user = await prisma.user.findUnique({ where: { id: challenge.userId } });
      if (!user) return res.status(404).json({ error: 'User not found' });
      if (user.status === 'suspended') return res.status(403).json({ error: 'Account suspended', code: 'ACCOUNT_SUSPENDED' });

      const tokens = await startSession(user, userAgentToShortLabel(req.headers['user-agent']));
      setRefreshCookie(res, tokens.refreshToken);

      res.json({
        verified: true,
        accessToken: tokens.accessToken,
        user: { id: user.id, email: user.email, displayName: user.displayName, role: user.role, companyId: user.companyId, avatarUrl: user.avatarUrl },
      });
    } else {
      res.status(400).json({ verified: false });
    }
  } catch {
    res.status(400).json({ verified: false });
  }
});

export default router;
