import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Lock, Mail } from 'lucide-react'
import { useAuthStore } from '../../store/authStore.js'
import { authErrorWord } from '../../lib/authErrorWord.js'
import { useLanguage, type WordKey } from '../../i18n'
import { authPagePath, resolveRedirect, returnPath } from '../../lib/authRedirect.js'
import { AuthShell } from '../../components/auth/AuthShell.js'
import { AuthField, PasswordField } from '../../components/auth/AuthField.js'
import { Say } from '../../components/auth/Say.js'
import { FormAlert, SubmitButton } from '../../components/auth/SubmitButton.js'
import { SocialSignIn } from '../../components/auth/SocialSignIn.js'

/** Sign in with email (or username/phone) and password, Google, or Apple. */
export default function Login() {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const login = useAuthStore((state) => state.login)
  const pending = useRef(false)
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<WordKey | null>(null)
  const [loading, setLoading] = useState(false)
  const next = returnPath(location.search, location.state)
  const justReset = params.get('reset') === '1'

  function goOn() {
    const user = useAuthStore.getState().user
    navigate(next ?? resolveRedirect(user?.roles, user?.companyId), { replace: true })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending.current || !identifier.trim() || !password) return
    pending.current = true
    setLoading(true)
    setError(null)
    try {
      await login({ email: identifier.trim(), password })
      goOn()
    } catch (err: unknown) {
      setError(authErrorWord(err, 'auth.loginFailed'))
    } finally {
      pending.current = false
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title={t('auth.loginTitle')}
      subtitle={t('auth.loginNote')}
      footer={<Say text="auth.newHere" link={<Link to={authPagePath('register', next)} className="inline-flex min-h-11 items-center font-semibold text-nh-primary hover:underline">{t('auth.createLink')}</Link>} />}
    >
      <SocialSignIn onSignedIn={goOn} onError={setError} />
      <form onSubmit={submit} noValidate>
        <fieldset disabled={loading} className="space-y-4">
          {justReset && !error && <FormAlert tone="success" message={t('auth.wasReset')} />}
          {error && <FormAlert message={t(error)} />}
          <AuthField
            label={t('auth.email')}
            icon={<Mail size={18} />}
            type="text"
            dir="ltr"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            hint={t('auth.emailHint')}
          />
          <div>
            <PasswordField
              label={t('auth.password')}
              icon={<Lock size={18} />}
              autoComplete="current-password"
              placeholder={t('auth.yourPassword')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className="text-end">
              <Link to={authPagePath('forgot-password', next)} className="inline-flex min-h-11 items-center text-[13px] font-medium text-nh-primary hover:underline">{t('auth.forgot')}</Link>
            </div>
          </div>
          <SubmitButton loading={loading} disabled={!identifier.trim() || !password} loadingText={t('auth.signingIn')}>{t('nav.signIn')}</SubmitButton>
        </fieldset>
      </form>
    </AuthShell>
  )
}
