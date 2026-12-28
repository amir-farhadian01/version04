import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useAuthStore } from '../../store/authStore.js'
import { authErrorWord } from '../../lib/authErrorWord.js'
import { useLanguage } from '../../i18n'
import {
  fetchAuthProviders,
  requestAppleCredential,
  requestGoogleAccessToken,
  SignInCancelled,
  type AuthProviders,
} from '../../services/authProviders.js'

function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.4-.4-3.5z" />
    </svg>
  )
}

function AppleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.37 12.62c-.02-2.36 1.93-3.5 2.02-3.55-1.1-1.61-2.82-1.83-3.43-1.85-1.46-.15-2.85.86-3.59.86-.74 0-1.88-.84-3.09-.82-1.59.02-3.06.93-3.88 2.35-1.66 2.87-.42 7.12 1.19 9.45.79 1.14 1.73 2.42 2.96 2.37 1.19-.05 1.64-.77 3.07-.77 1.44 0 1.84.77 3.09.74 1.28-.02 2.09-1.16 2.87-2.3.9-1.32 1.27-2.6 1.29-2.67-.03-.01-2.48-.95-2.5-3.81zM14.02 5.67c.65-.79 1.09-1.89.97-2.98-.94.04-2.07.62-2.74 1.41-.6.7-1.13 1.82-.99 2.89 1.05.08 2.12-.53 2.76-1.32z" />
    </svg>
  )
}

type Provider = 'google' | 'apple'

/**
 * “Continue with Google / Apple” buttons. Only providers the server has keys
 * for are shown; in local development an unconfigured provider is shown as a
 * disabled preview so the layout can be reviewed.
 */
export function SocialSignIn({ onSignedIn, onError, mode = 'signin' }: {
  onSignedIn: (result: { needsOnboarding: boolean }) => void
  onError: (message: string) => void
  mode?: 'signin' | 'signup'
}) {
  const { t } = useLanguage()
  const socialLogin = useAuthStore((state) => state.socialLogin)
  const [providers, setProviders] = useState<AuthProviders | null>(null)
  const [busy, setBusy] = useState<Provider | null>(null)

  useEffect(() => {
    let active = true
    fetchAuthProviders().then((value) => { if (active) setProviders(value) })
    return () => { active = false }
  }, [])

  const preview = import.meta.env.DEV
  const showGoogle = !!providers && (providers.google.enabled || preview)
  const showApple = !!providers && (providers.apple.enabled || preview)
  if (!showGoogle && !showApple) return null

  async function run(provider: Provider) {
    if (busy || !providers || !socialLogin) return
    setBusy(provider)
    onError('')
    try {
      let result: { needsOnboarding: boolean }
      if (provider === 'google') {
        const accessToken = await requestGoogleAccessToken(providers.google.clientId!)
        result = await socialLogin('google', { accessToken })
      } else {
        const credential = await requestAppleCredential(providers.apple.clientId!, providers.apple.redirectUri!)
        result = await socialLogin('apple', credential)
      }
      onSignedIn(result)
    } catch (err) {
      if (!(err instanceof SignInCancelled)) {
        onError(t(authErrorWord(err, 'auth.withFailed'), { provider: provider === 'google' ? 'Google' : 'Apple' }))
      }
    } finally {
      setBusy(null)
    }
  }

  const verb = mode === 'signup' ? 'auth.signUpWith' : 'auth.with'
  const base = 'relative flex h-12 w-full items-center justify-center gap-3 rounded-xl text-[15px] font-semibold transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nh-primary'

  return (
    <div className="space-y-3">
      {showGoogle && (
        <button
          type="button"
          onClick={() => run('google')}
          disabled={!providers?.google.enabled || busy !== null}
          title={providers?.google.enabled ? undefined : t('auth.notSetUp', { provider: 'Google' })}
          className={`${base} border border-nh-border-elevated bg-white text-[#1f1f1f] hover:bg-[#f2f2f2]`}
        >
          {busy === 'google' ? <Loader2 size={20} className="animate-spin" aria-hidden="true" /> : <GoogleLogo />}
          {t(verb, { provider: 'Google' })}
        </button>
      )}
      {showApple && (
        <button
          type="button"
          onClick={() => run('apple')}
          disabled={!providers?.apple.enabled || busy !== null}
          title={providers?.apple.enabled ? undefined : t('auth.notSetUp', { provider: 'Apple' })}
          className={`${base} border border-white/15 bg-black text-white hover:bg-[#111]`}
        >
          {busy === 'apple' ? <Loader2 size={20} className="animate-spin" aria-hidden="true" /> : <AppleLogo />}
          {t(verb, { provider: 'Apple' })}
        </button>
      )}
      {preview && providers && (!providers.google.enabled || !providers.apple.enabled) && (
        <p className="text-center text-[12px] text-nh-text-secondary">
          Dev preview: {[!providers.google.enabled && 'Google', !providers.apple.enabled && 'Apple'].filter(Boolean).join(' and ')} sign-in needs its client ID on the server.
        </p>
      )}
      <div className="flex items-center gap-4 py-2 text-[12px] font-medium uppercase tracking-wider text-nh-text-secondary">
        <span className="h-px flex-1 bg-nh-border" /> {t('auth.orEmail')} <span className="h-px flex-1 bg-nh-border" />
      </div>
    </div>
  )
}
