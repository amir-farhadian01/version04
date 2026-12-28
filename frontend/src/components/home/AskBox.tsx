import { useState, type FormEvent } from 'react'
import { useLanguage } from '../../i18n'
import { useAskHome } from '../../services/homeToday'

export default function AskBox() {
  const { t, dir } = useLanguage()
  const [question, setQuestion] = useState('')
  const ask = useAskHome()
  const send = (event: FormEvent) => {
    event.preventDefault()
    if (question.trim().length >= 3 && !ask.isPending) ask.mutate(question.trim())
  }
  return (
    <section aria-labelledby="ask">
      <h2 id="ask" className="text-2xl font-extrabold text-nh-text">{t('ask.title')}</h2>
      <p className="mb-3 text-base text-nh-text-secondary">{t('ask.note')}</p>
      <form onSubmit={send} className="flex gap-2">
        <input value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={300} dir={question ? 'auto' : dir} aria-label={t('ask.label')} placeholder={t('ask.example')}
          className="min-h-12 min-w-0 flex-1 rounded-xl border border-nh-border-elevated bg-nh-surface px-4 text-base text-nh-text placeholder:text-nh-text-secondary" />
        <button type="submit" disabled={ask.isPending} className="min-h-12 rounded-xl border-0 bg-nh-primary px-5 text-base font-bold text-white cursor-pointer disabled:opacity-60">{t(ask.isPending ? 'ask.sending' : 'ask.send')}</button>
      </form>
      <div aria-live="polite">
        {ask.isError && <p className="mt-3 text-base text-nh-danger">{t('ask.failed')}</p>}
        {ask.data && <p dir="auto" className="mt-3 whitespace-pre-line rounded-xl bg-nh-surface-elevated p-4 text-base text-nh-text">{ask.data}</p>}
      </div>
    </section>
  )
}
