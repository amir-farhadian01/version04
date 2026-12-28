import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, Mail, MailCheck } from 'lucide-react'
import api from '../../lib/api.js'
import { authErrorWord } from '../../lib/authErrorWord.js'
import { useLanguage, type WordKey } from '../../i18n'
import { authPagePath, returnPath } from '../../lib/authRedirect.js'
import { AuthShell } from '../../components/auth/AuthShell.js'
import { AuthField } from '../../components/auth/AuthField.js'
import { Say } from '../../components/auth/Say.js'
import { FormAlert, SubmitButton } from '../../components/auth/SubmitButton.js'

export default function ForgotPassword() {
  const { t } = useLanguage()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<WordKey | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (loading || !email.trim()) return
    setLoading(true)
    setError(null)
    try {
      await api.post('/auth/forgot-password', { email: email.trim() })
      setSent(true)
    } catch (err) {
      setError(authErrorWord(err, 'auth.failed'))
    } finally {
      setLoading(false)
    }
  }

  const back = <Link to={authPagePath('login', returnPath(location.search, location.state))} className="inline-flex items-center gap-1.5 font-semibold text-nh-primary hover:underline"><ArrowLeft size={16} aria-hidden="true" className="rtl:rotate-180" /> {t('auth.back')}</Link>

  if (sent) {
    return (
      <AuthShell title={t('auth.sentTitle')} footer={back}>
        <div className="rounded-2xl border border-nh-border bg-nh-surface p-6 text-center">
          <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-nh-success/15 text-nh-success"><MailCheck size={28} aria-hidden="true" /></span>
          <p className="text-[15px] leading-relaxed text-nh-text-secondary" role="status">
            <Say text="auth.sentNote" email={<bdi className="font-semibold text-nh-text">{email.trim()}</bdi>} />
          </p>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell title={t('auth.resetTitle')} subtitle={t('auth.resetNote')} footer={back}>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={loading} className="space-y-4">
          {error && <FormAlert message={t(error)} />}
          <AuthField label={t('auth.email')} icon={<Mail size={18} />} dir="ltr" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
            value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          <SubmitButton loading={loading} disabled={!email.trim()} loadingText={t('auth.sendingLink')}>{t('auth.sendLink')}</SubmitButton>
        </fieldset>
      </form>
    </AuthShell>
  )
}
