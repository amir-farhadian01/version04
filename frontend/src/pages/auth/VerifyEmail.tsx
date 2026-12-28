import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../../lib/api.js'
import { useAuthStore } from '../../store/authStore.js'
import { apiErrorMessage } from '../../lib/apiError.js'
import { AuthShell } from '../../components/auth/AuthShell.js'
import { FormAlert, SubmitButton } from '../../components/auth/SubmitButton.js'

/** Where the link in the confirmation email leads. The person presses a button, so a mail scanner that opens the link uses nothing up. */
export default function VerifyEmail() {
  const token = useSearchParams()[0].get('token') ?? ''
  const email = useAuthStore((state) => state.user?.email)
  const logout = useAuthStore((state) => state.logout)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  async function confirm() {
    if (loading) return
    setLoading(true)
    setError('')
    try {
      await api.post('/kyc/v2/level1/verify-email/confirm', { token })
      setDone(true)
    } catch (err) {
      const refused = (err as { response?: { status?: number } }).response?.status === 400
      setError(refused ? 'This link is not valid any more, or belongs to another account. Send a new one.' : apiErrorMessage(err, 'We could not confirm your email. Try again.'))
    } finally {
      setLoading(false)
    }
  }

  const footer = <Link to="/profile/kyc" className="font-semibold text-nh-primary hover:underline">{done ? 'Continue your verification' : 'Send a new link'}</Link>
  if (done) return <AuthShell title="Email confirmed" subtitle={email ? `The address ${email} is confirmed.` : 'Your email address is confirmed.'} footer={footer}><FormAlert tone="success" message="You can go on with your verification." /></AuthShell>
  if (!token) return <AuthShell title="Link not valid" subtitle="This link is missing its code. Send a new one to continue." footer={footer}>{null}</AuthShell>
  return (
    <AuthShell title="Confirm your email" subtitle={email ? `You are signed in as ${email}. Press the button to confirm that this address is yours.` : 'Press the button to confirm that this address is yours.'} footer={footer}>
      <form onSubmit={(event) => { event.preventDefault(); void confirm() }} className="space-y-4">
        {error && <FormAlert message={error} />}
        <SubmitButton loading={loading} loadingText="Confirming…">Confirm my email</SubmitButton>
        {/* Signing out leads to the sign-in page, which comes back here. */}
        <button type="button" onClick={logout} className="w-full py-2 font-semibold text-nh-primary hover:underline">Use another account</button>
      </form>
    </AuthShell>
  )
}
