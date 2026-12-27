import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Lock } from 'lucide-react'
import api from '../../lib/api.js'
import { useAuthStore } from '../../store/authStore.js'
import { apiErrorMessage } from '../../lib/apiError.js'
import { AuthShell } from '../../components/auth/AuthShell.js'
import { PasswordField } from '../../components/auth/AuthField.js'
import { FormAlert, SubmitButton } from '../../components/auth/SubmitButton.js'

const MIN_PASSWORD = 8

export default function ResetPassword() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const logout = useAuthStore((state) => state.logout)
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const mismatch = confirm.length > 0 && confirm !== password
  const ready = password.length >= MIN_PASSWORD && confirm === password

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (loading || !ready) return
    setLoading(true)
    setError('')
    try {
      await api.post('/auth/reset-password', { token, newPassword: password })
      // The new password ended every session, so a session in this browser ends too.
      logout()
      navigate('/auth/login?reset=1', { replace: true })
    } catch (err) {
      setError(apiErrorMessage(err, 'This reset link is invalid or has expired.'))
    } finally {
      setLoading(false)
    }
  }

  const footer = <Link to="/auth/login" className="font-semibold text-nh-primary hover:underline">Back to sign in</Link>

  if (!token) {
    return (
      <AuthShell title="Link not valid" subtitle="This password reset link is missing its code. Request a new one to continue." footer={footer}>
        <Link to="/auth/forgot-password" className="flex h-12 w-full items-center justify-center rounded-xl bg-nh-primary font-bold text-white hover:brightness-110">Request a new link</Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Choose a new password" subtitle="Pick something you haven’t used here before." footer={footer}>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={loading} className="space-y-4">
          {error && <FormAlert message={error} />}
          <PasswordField label="New password" icon={<Lock size={18} />} autoComplete="new-password" showStrength
            value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`At least ${MIN_PASSWORD} characters`} />
          <PasswordField label="Confirm new password" icon={<Lock size={18} />} autoComplete="new-password"
            value={confirm} onChange={(e) => setConfirm(e.target.value)} error={mismatch ? 'Passwords don’t match.' : null} />
          <SubmitButton loading={loading} disabled={!ready} loadingText="Saving…">Update password</SubmitButton>
        </fieldset>
      </form>
    </AuthShell>
  )
}
