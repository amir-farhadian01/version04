import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Lock } from 'lucide-react'
import api from '../../lib/api.js'
import { useAuthStore } from '../../store/authStore.js'
import { authErrorWord } from '../../lib/authErrorWord.js'
import { useLanguage, type WordKey } from '../../i18n'
import { AuthShell } from '../../components/auth/AuthShell.js'
import { PasswordField } from '../../components/auth/AuthField.js'
import { FormAlert, SubmitButton } from '../../components/auth/SubmitButton.js'

const MIN_PASSWORD = 8

export default function ResetPassword() {
  const { t, number } = useLanguage()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const logout = useAuthStore((state) => state.logout)
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<WordKey | null>(null)

  const mismatch = confirm.length > 0 && confirm !== password
  const ready = password.length >= MIN_PASSWORD && confirm === password

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (loading || !ready) return
    setLoading(true)
    setError(null)
    try {
      await api.post('/auth/reset-password', { token, newPassword: password })
      // The new password ended every session, so a session in this browser ends too.
      logout()
      navigate('/auth/login?reset=1', { replace: true })
    } catch (err) {
      setError(authErrorWord(err, 'auth.failed'))
    } finally {
      setLoading(false)
    }
  }

  const footer = <Link to="/auth/login" className="font-semibold text-nh-primary hover:underline">{t('auth.back')}</Link>

  if (!token) {
    return (
      <AuthShell title={t('auth.linkBad')} subtitle={t('auth.resetNoCode')} footer={footer}>
        <Link to="/auth/forgot-password" className="flex h-12 w-full items-center justify-center rounded-xl bg-nh-primary font-bold text-white hover:brightness-110">{t('auth.newLink')}</Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title={t('auth.chooseTitle')} subtitle={t('auth.chooseNote')} footer={footer}>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={loading} className="space-y-4">
          {error && <FormAlert message={t(error)} />}
          <PasswordField label={t('auth.newPassword')} icon={<Lock size={18} />} autoComplete="new-password" showStrength
            value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t('auth.atLeast', { n: number(MIN_PASSWORD) })} />
          <PasswordField label={t('auth.confirmPassword')} icon={<Lock size={18} />} autoComplete="new-password"
            value={confirm} onChange={(e) => setConfirm(e.target.value)} error={mismatch ? t('auth.mismatch') : null} />
          <SubmitButton loading={loading} disabled={!ready} loadingText={t('auth.saving')}>{t('auth.updatePassword')}</SubmitButton>
        </fieldset>
      </form>
    </AuthShell>
  )
}
