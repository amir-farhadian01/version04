import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../../i18n'
import api from '../../lib/api.js'

export type InformationSlug = 'about' | 'contact' | 'terms' | 'privacy'
/** The title is in the bar above, in the language of the reader. */
interface PublicPage { content: string; lastEdit: string }

export default function InformationPage({ slug }: { slug: InformationSlug }) {
  const { t, fullDate } = useLanguage()
  const [page, setPage] = useState<PublicPage | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    setState('loading')
    setPage(null)
    api.get<{ data: PublicPage }>('/pages/' + slug)
      .then((res) => {
        if (active) { setPage(res.data.data); setState('ready') }
      })
      .catch((err: unknown) => {
        if (active) setState((err as { response?: { status?: number } }).response?.status === 404 ? 'missing' : 'error')
      })
    return () => { active = false }
  }, [slug, attempt])
  return (
    <article className="px-5 py-6 text-lg text-nh-text">
      {state === 'loading' && <p role="status">{t('biz.loading')}</p>}
      {state === 'missing' && <p role="status">{t('info.missing')}</p>}
      {state === 'error' && <div role="alert">
        <p>{t('info.failed')}</p>
        <button type="button" className="mt-3 min-h-12 cursor-pointer rounded-xl border-0 bg-nh-primary px-5 text-lg font-bold text-white" onClick={() => setAttempt((n) => n + 1)}>{t('biz.retry')}</button>
      </div>}
      {state === 'ready' && page && <>
        <p className="mb-4 text-base text-nh-text-secondary">{t('info.updated', { date: fullDate(new Date(page.lastEdit)) })}</p>
        <div dir="auto" className="whitespace-pre-wrap break-words leading-8">{page.content}</div>
      </>}
      <Link to="/" className="mt-6 inline-flex min-h-12 items-center font-bold text-nh-primary">{t('request.sentHome')}</Link>
    </article>
  )
}
