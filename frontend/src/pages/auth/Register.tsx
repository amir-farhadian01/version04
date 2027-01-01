import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Lock, Mail, Phone, User } from 'lucide-react'
import { useAuthStore } from '../../store/authStore.js'
import { authErrorWord } from '../../lib/authErrorWord.js'
import { useLanguage, type WordKey } from '../../i18n'
import { authPagePath, resolveRedirect, returnPath } from '../../lib/authRedirect.js'
import { AuthShell } from '../../components/auth/AuthShell.js'
import { AuthField, PasswordField } from '../../components/auth/AuthField.js'
import { Say } from '../../components/auth/Say.js'
import { FormAlert, SubmitButton } from '../../components/auth/SubmitButton.js'
import { SocialSignIn } from '../../components/auth/SocialSignIn.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const MIN_PASSWORD = 8

export default function Register() {
  const { t, number } = useLanguage()
  const register = useAuthStore((state) => state.register)
  const navigate = useNavigate()
  const location = useLocation()
  const next = returnPath(location.search, location.state)
  const pending = useRef(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<WordKey | null>(null)
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '', phone: '' })

  const firstNameError = touched.firstName && !form.firstName.trim() ? t('auth.needFirst') : null
  const lastNameError = touched.lastName && !form.lastName.trim() ? t('auth.needLast') : null
  const emailError = !touched.email || EMAIL_PATTERN.test(form.email.trim()) ? null
    : form.email.trim() ? t('auth.badEmail') : t('auth.needEmail')
  const passwordError = touched.password && form.password && form.password.length < MIN_PASSWORD ? t('auth.useAtLeast', { n: number(MIN_PASSWORD) }) : null
  const ready = form.firstName.trim() && form.lastName.trim() && EMAIL_PATTERN.test(form.email.trim()) && form.password.length >= MIN_PASSWORD

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: event.target.value })
  const blur = (key: string) => () => setTouched((t) => ({ ...t, [key]: true }))

  function goOn() {
    const user = useAuthStore.getState?.().user
    navigate(next ?? (user ? resolveRedirect(user.roles, user.companyId) : '/app/home'), { replace: true })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending.current) return
    if (!ready) {
      setTouched({ firstName: true, lastName: true, email: true, password: true })
      return
    }
    pending.current = true
    setLoading(true)
    setError(null)
    try {
      await register({ ...form, firstName: form.firstName.trim(), lastName: form.lastName.trim(), email: form.email.trim(), phone: form.phone.trim() })
      goOn()
    } catch (err: unknown) {
      setError(authErrorWord(err, 'auth.registerFailed'))
    } finally {
      pending.current = false
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title={t('auth.registerTitle')}
      subtitle={t('auth.registerNote')}
      footer={<Say text="auth.haveAccount" link={<Link to={authPagePath('login', next)} className="inline-flex min-h-11 items-center font-semibold text-nh-primary hover:underline">{t('nav.signIn')}</Link>} />}
    >
      <SocialSignIn mode="signup" onSignedIn={goOn} onError={setError} />
      <form onSubmit={submit} noValidate>
        <fieldset disabled={loading} className="space-y-4">
          {error && <FormAlert message={t(error)} />}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <AuthField label={t('auth.firstName')} icon={<User size={18} />} autoComplete="given-name" required value={form.firstName} onChange={set('firstName')} onBlur={blur('firstName')} error={firstNameError} placeholder="Sara" />
            <AuthField label={t('auth.lastName')} autoComplete="family-name" required value={form.lastName} onChange={set('lastName')} onBlur={blur('lastName')} error={lastNameError} placeholder="Karimi" />
          </div>
          <AuthField label={t('auth.email')} icon={<Mail size={18} />} dir="ltr" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required
            value={form.email} onChange={set('email')} onBlur={blur('email')} error={emailError} placeholder="you@example.com" />
          <PasswordField label={t('auth.password')} icon={<Lock size={18} />} autoComplete="new-password" required showStrength
            value={form.password} onChange={set('password')} onBlur={blur('password')} error={passwordError}
            placeholder={t('auth.atLeast', { n: number(MIN_PASSWORD) })} />
          <AuthField label={t('auth.phone')} icon={<Phone size={18} />} dir="ltr" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="+1 416 555 0100" />
          <SubmitButton loading={loading} loadingText={t('auth.creating')}>{t('auth.create')}</SubmitButton>
          <p className="text-center text-sm leading-relaxed text-nh-text-secondary">
            <Say
              text="auth.agree"
              terms={<Link to="/terms" target="_blank" className="underline hover:text-nh-text">{t('auth.terms')}</Link>}
              privacy={<Link to="/privacy" target="_blank" className="underline hover:text-nh-text">{t('auth.privacy')}</Link>}
            />
          </p>
        </fieldset>
      </form>
    </AuthShell>
  )
}
