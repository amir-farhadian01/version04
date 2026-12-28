import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../../lib/api.js'
import { useAuthStore } from '../../store/authStore.js'
import { authErrorWord } from '../../lib/authErrorWord.js'
import { useLanguage, type WordKey } from '../../i18n'
import { AuthShell } from '../../components/auth/AuthShell.js'
import { Say } from '../../components/auth/Say.js'
import { FormAlert, SubmitButton } from '../../components/auth/SubmitButton.js'

/** Where the link in the confirmation email leads. The person presses a button, so a mail scanner that opens the link uses nothing up. */
export default function VerifyEmail() {
  const { t } = useLanguage()
  const token = useSearchParams()[0].get('token') ?? ''
  const email = useAuthStore((state) => state.user?.email)
  const logout = useAuthStore((state) => state.logout)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<WordKey | null>(null)
  const [done, setDone] = useState(false)

  async function confirm() {
    if (loading) return
    setLoading(true)
    setError(null)
    try {
      await api.post('/kyc/v2/level1/verify-email/confirm', { token })
      setDone(true)
    } catch (err) {
      const refused = (err as { response?: { status?: number } }).response?.status === 400
      setError(refused ? 'auth.verifyOld' : authErrorWord(err, 'auth.verifyFailed'))
    } finally {
      setLoading(false)
    }
  }

  const footer = <Link to="/profile/kyc" className="font-semibold text-nh-primary hover:underline">{t(done ? 'auth.continueVerify' : 'auth.sendNew')}</Link>
  const address = <bdi>{email}</bdi>
  if (done) return <AuthShell title={t('auth.verified')} subtitle={email ? <Say text="auth.verifiedAs" email={address} /> : t('auth.verifiedNote')} footer={footer}><FormAlert tone="success" message={t('auth.goOn')} /></AuthShell>
  if (!token) return <AuthShell title={t('auth.linkBad')} subtitle={t('auth.verifyNoCode')} footer={footer}>{null}</AuthShell>
  return (
    <AuthShell title={t('auth.verifyTitle')} subtitle={email ? <Say text="auth.verifyAs" email={address} /> : t('auth.verifyNote')} footer={footer}>
      <form onSubmit={(event) => { event.preventDefault(); void confirm() }} className="space-y-4">
        {error && <FormAlert message={t(error)} />}
        <SubmitButton loading={loading} loadingText={t('auth.confirming')}>{t('auth.confirm')}</SubmitButton>
        {/* Signing out leads to the sign-in page, which comes back here. */}
        <button type="button" onClick={logout} className="w-full py-2 font-semibold text-nh-primary hover:underline">{t('auth.otherAccount')}</button>
      </form>
    </AuthShell>
  )
}
