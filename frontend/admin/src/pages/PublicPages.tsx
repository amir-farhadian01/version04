import { useEffect, useState, type FormEvent } from 'react'
import api from '../lib/api.js'

const pageNames = {
  about: 'About us', contact: 'Contact us', terms: 'Terms and conditions', privacy: 'Privacy',
}
type Slug = keyof typeof pageNames
interface PageRecord { id: string; title: string; slug: string; content: string; status: string }
interface FormState { title: string; content: string; status: 'draft' | 'published' }
function formFor(slug: Slug, pages: PageRecord[]): FormState {
  const row = pages.find((p) => p.slug === slug)
  return row
    ? { title: row.title, content: row.content, status: row.status === 'published' ? 'published' : 'draft' }
    : { title: pageNames[slug], content: '', status: 'draft' }
}

export default function PublicPages() {
  const [pages, setPages] = useState<PageRecord[]>([])
  const [slug, setSlug] = useState<Slug>('about')
  const [form, setForm] = useState<FormState>(formFor('about', []))
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    api.get<PageRecord[]>('/admin/pages')
      .then((res) => {
        if (!active) return
        setPages(res.data)
        // Together with the pages and not in an effect after them, which could replace early typing.
        setForm(formFor(slug, res.data))
        setError('')
      })
      .catch(() => { if (active) setError('Could not load pages. Please try again.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [reload]) // eslint-disable-line react-hooks/exhaustive-deps -- the page cannot change while it loads

  function showPage(next: Slug) {
    setNotice('')
    setError('')
    setSlug(next)
    setForm(formFor(next, pages))
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!form.title.trim() || !form.content.trim()) {
      setError('Title and content are required.')
      return
    }
    if (form.status === 'published' && /\[\[|\]\]/.test(form.content)) {
      setError('Resolve draft placeholders before publishing. Save as draft to keep reviewing.')
      return
    }
    const body = { title: form.title.trim(), slug, content: form.content, status: form.status }
    const existing = pages.find((p) => p.slug === slug)
    setSaving(true)
    try {
      const result = existing
        ? await api.put<PageRecord>('/admin/pages/' + existing.id, body)
        : await api.post<PageRecord>('/admin/pages', body)
      setPages((old) => [...old.filter((p) => p.slug !== slug), result.data])
      setForm(formFor(slug, [result.data]))
      setNotice(form.status === 'published' ? 'Published page saved.' : 'Draft saved. It is not publicly visible.')
    } catch {
      setError('Could not save this page. Your changes are still here; please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="max-w-4xl space-y-5 text-nh-admin-text">
      <h1 className="text-2xl font-bold">Public pages</h1>
      <p className="text-sm text-nh-admin-text-secondary">
        Edit the site information using the existing page CMS. Content is plain text.
        Drafts remain private. Publish only reviewed, accurate copy.
      </p>
      <p className="rounded-xl border border-nh-admin-border p-4 text-sm">
        Terms and Privacy need approved operator, contact and commercial details.
        Include the approved version and effective date in the text. Publishing a page does not record user consent to a policy version.
      </p>
      {error && <div role="alert">{error}
        {loading === false && pages.length === 0 && <button type="button" className="ml-3 underline" onClick={() => setReload((n) => n + 1)}>Reload pages</button>}
      </div>}
      {notice && <p role="status">{notice}</p>}
      {loading ? <p role="status">Loading pages…</p> : <form onSubmit={save} className="space-y-4">
        <label className="block">Page
          <select className="mt-1 block w-full rounded border border-nh-admin-border bg-nh-admin-surface p-3" value={slug} disabled={saving}
            onChange={(e) => showPage(e.target.value as Slug)}>
            {Object.entries(pageNames).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
        <p className="text-sm">Public path: <code>{'/' + slug}</code></p>
        <label className="block">Title
          <input className="mt-1 block w-full rounded border border-nh-admin-border bg-nh-admin-surface p-3" value={form.title}
            disabled={saving} required onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </label>
        <label className="block">Content
          <textarea className="mt-1 block w-full rounded border border-nh-admin-border bg-nh-admin-surface p-3" rows={16}
            value={form.content} disabled={saving} required onChange={(e) => setForm({ ...form, content: e.target.value })} />
        </label>
        <label className="block">Publication status
          <select className="mt-1 block rounded border border-nh-admin-border bg-nh-admin-surface p-3" value={form.status} disabled={saving}
            onChange={(e) => setForm({ ...form, status: e.target.value as FormState['status'] })}>
            <option value="draft">Draft — private</option>
            <option value="published">Published — public</option>
          </select>
        </label>
        <button type="submit" disabled={saving || !form.title.trim() || !form.content.trim()}
          className="rounded-xl bg-nh-admin-primary px-5 py-3 font-bold disabled:opacity-50">
          {saving ? 'Saving…' : 'Save page'}
        </button>
      </form>}
    </section>
  )
}
