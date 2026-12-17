import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Lock, Mail, Phone, User } from 'lucide-react'
import { useAuthStore } from '../../store/authStore.js'
import { apiErrorMessage } from '../../lib/apiError.js'
import { resolveRedirect, safeNextPath } from '../../lib/authRedirect.js'
import { AuthShell } from '../../components/auth/AuthShell.js'
import { AuthField, PasswordField } from '../../components/auth/AuthField.js'
import { FormAlert, SubmitButton } from '../../components/auth/SubmitButton.js'
import { SocialSignIn } from '../../components/auth/SocialSignIn.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const MIN_PASSWORD = 8

export default function Register() {
  const register = useAuthStore((state) => state.register)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const pending = useRef(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '', phone: '' })

  const firstNameError = touched.firstName && !form.firstName.trim() ? 'Enter your first name.' : null
  const lastNameError = touched.lastName && !form.lastName.trim() ? 'Enter your last name.' : null
  const emailError = !touched.email || EMAIL_PATTERN.test(form.email.trim()) ? null
    : form.email.trim() ? 'Enter a valid email address.' : 'Enter your email address.'
  const passwordError = touched.password && form.password && form.password.length < MIN_PASSWORD ? `Use at least ${MIN_PASSWORD} characters.` : null
  const ready = form.firstName.trim() && form.lastName.trim() && EMAIL_PATTERN.test(form.email.trim()) && form.password.length >= MIN_PASSWORD

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: event.target.value })
  const blur = (key: string) => () => setTouched((t) => ({ ...t, [key]: true }))

  function goOn() {
    const next = safeNextPath(params.get('next')) ?? safeNextPath(params.get('returnTo'))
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
    setError('')
    try {
      await register({ ...form, firstName: form.firstName.trim(), lastName: form.lastName.trim(), email: form.email.trim(), phone: form.phone.trim() })
      goOn()
    } catch (err: unknown) {
      setError(apiErrorMessage(err, 'Could not create your account. Please try again.'))
    } finally {
      pending.current = false
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Join your neighbours. It takes less than a minute."
      footer={<>Already have an account? <Link to="/auth/login" className="font-semibold text-nh-primary hover:underline">Sign in</Link></>}
    >
      <SocialSignIn mode="signup" onSignedIn={goOn} onError={setError} />
      <form onSubmit={submit} noValidate>
        <fieldset disabled={loading} className="space-y-4">
          {error && <FormAlert message={error} />}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <AuthField label="First name" icon={<User size={18} />} autoComplete="given-name" required value={form.firstName} onChange={set('firstName')} onBlur={blur('firstName')} error={firstNameError} placeholder="Sara" />
            <AuthField label="Last name" autoComplete="family-name" required value={form.lastName} onChange={set('lastName')} onBlur={blur('lastName')} error={lastNameError} placeholder="Karimi" />
          </div>
          <AuthField label="Email" icon={<Mail size={18} />} type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required
            value={form.email} onChange={set('email')} onBlur={blur('email')} error={emailError} placeholder="you@example.com" />
          <PasswordField label="Password" icon={<Lock size={18} />} autoComplete="new-password" required showStrength
            value={form.password} onChange={set('password')} onBlur={blur('password')} error={passwordError}
            placeholder={`At least ${MIN_PASSWORD} characters`} />
          <AuthField label="Phone (optional)" icon={<Phone size={18} />} type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="+1 416 555 0100" />
          <SubmitButton loading={loading} loadingText="Creating account…">Create account</SubmitButton>
          <p className="text-center text-[12px] leading-relaxed text-nh-text-secondary">
            By creating an account you agree to our <Link to="/terms" className="underline hover:text-nh-text-secondary">Terms</Link> and <Link to="/privacy" className="underline hover:text-nh-text-secondary">Privacy Policy</Link>.
          </p>
        </fieldset>
      </form>
    </AuthShell>
  )
}
