import type { WordKey } from '../i18n'
import { apiErrorCode } from './apiError.js'

const WORDS = new Map<string | undefined, WordKey>(Object.entries({
  INVALID_CREDENTIALS: 'auth.wrong',
  ACCOUNT_SUSPENDED: 'auth.suspended',
  INVALID_EMAIL: 'auth.badEmail',
  INVALID_PHONE: 'auth.badPhone',
  WEAK_PASSWORD: 'auth.badPassword',
  EMAIL_TAKEN: 'auth.emailTaken',
  PHONE_TAKEN: 'auth.phoneTaken',
  ACCOUNT_EXISTS: 'auth.exists',
  PASSWORD_ACCOUNT_EXISTS: 'auth.usePassword',
  PROVIDER_ALREADY_LINKED: 'auth.usePassword',
  EMAIL_NOT_VERIFIED: 'auth.unverified',
  APPLE_EMAIL_NOT_VERIFIED: 'auth.unverified',
  EMAIL_NOT_CONFIGURED: 'auth.noMail',
  RATE_LIMIT_EXCEEDED: 'auth.tooMany',
  INVALID_TOKEN: 'auth.linkOld',
  TOKEN_USED: 'auth.linkOld',
  TOKEN_EXPIRED: 'auth.linkOld',
} as const))

/** The words for an answer of the sign-in server. Its own text is English, so an answer without a known code gets `fallback`. */
export function authErrorWord(error: unknown, fallback: WordKey): WordKey {
  return WORDS.get(apiErrorCode(error)) ?? fallback
}
