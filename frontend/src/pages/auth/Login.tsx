import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Lock, Mail } from 'lucide-react'
import { useAuthStore } from '../../store/authStore.js'
import { apiErrorMessage } from '../../lib/apiError.js'
import { authPagePath, resolveRedirect, returnPath } from '../../lib/authRedirect.js'
import { AuthShell } from '../../components/auth/AuthShell.js'
import { AuthField, PasswordField } from '../../components/auth/AuthField.js'
import { FormAlert, SubmitButton } from '../../components/auth/SubmitButton.js'
import { SocialSignIn } from '../../components/auth/SocialSignIn.js'

/** Sign in with email (or username/phone) and password, Google, or Apple. */
export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const login = useAuthStore((state) => state.login)
  const pending = useRef(false)
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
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
    setError('')
    try {
      await login({ email: identifier.trim(), password })
      goOn()
    } catch (err: unknown) {
      setError(apiErrorMessage(err, 'Sign-in failed. Please try again.'))
    } finally {
      pending.current = false
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to see what’s happening around you."
      footer={<>New to Neighborly? <Link to={authPagePath('register', next)} className="font-semibold text-nh-primary hover:underline">Create an account</Link></>}
    >
      <SocialSignIn onSignedIn={goOn} onError={setError} />
      <form onSubmit={submit} noValidate>
        <fieldset disabled={loading} className="space-y-4">
          {justReset && !error && <FormAlert tone="success" message="Your password was updated. Sign in with your new password." />}
          {error && <FormAlert message={error} />}
          <AuthField
            label="Email"
            icon={<Mail size={18} />}
            type="text"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            hint="You can also use your username or phone number."
          />
          <div>
            <PasswordField
              label="Password"
              icon={<Lock size={18} />}
              autoComplete="current-password"
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className="mt-2 text-right">
              <Link to={authPagePath('forgot-password', next)} className="text-[13px] font-medium text-nh-primary hover:underline">Forgot password?</Link>
            </div>
          </div>
          <SubmitButton loading={loading} disabled={!identifier.trim() || !password} loadingText="Signing in…">Sign in</SubmitButton>
        </fieldset>
      </form>
    </AuthShell>
  )
}
