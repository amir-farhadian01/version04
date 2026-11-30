import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../lib/api.js'

export type InformationSlug = 'about' | 'contact' | 'terms' | 'privacy'
const titles: Record<InformationSlug, string> = {
  about: 'About Neighborly', contact: 'Contact us',
  terms: 'Terms and conditions', privacy: 'Privacy',
}
interface PublicPage { title: string; content: string; lastEdit: string }

export default function InformationPage({ slug }: { slug: InformationSlug }) {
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
    <article className="p-5 pb-10 text-nh-text">
      <h1 className="mb-4 text-2xl font-bold">{page?.title ?? titles[slug]}</h1>
      {state === 'loading' && <p role="status">Loading page…</p>}
      {state === 'missing' && (
        <p role="status">This page has not been published yet. Launch information is still being confirmed.</p>
      )}
      {state === 'error' && <div role="alert">
        <p>We could not load this page. Please try again.</p>
        <button type="button" className="my-3 underline" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
      </div>}
      {state === 'ready' && page && <>
        <p className="mb-4 text-xs text-nh-text-muted">Last updated: {new Date(page.lastEdit).toLocaleDateString()}</p>
        <div className="whitespace-pre-wrap break-words text-sm leading-7">{page.content}</div>
      </>}
      <Link to="/" className="mt-6 inline-block underline">Return home</Link>
    </article>
  )
}
