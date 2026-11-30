import { Archive, Edit3, Plus } from 'lucide-react'

export interface NewsArticle {
  id: string
  title: string
  body: string
  summary: string | null
  imageUrl: string | null
  category: string
  isActive: boolean
  isFeatured: boolean
  publishedAt: string | null
  scheduledAt: string | null
  expiresAt: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface NewsFormData {
  title: string
  body: string
  summary: string
  imageUrl: string
  category: string
  isActive: boolean
  isFeatured: boolean
  publishedAt: string
  scheduledAt: string
  expiresAt: string
}

const NEWS_CATEGORIES = [
  { value: 'sports', label: 'Sports' },
  { value: 'community', label: 'Community' },
  { value: 'events', label: 'Events' },
  { value: 'city', label: 'City' },
  { value: 'promotions', label: 'Promotions' },
]

interface NewsListProps {
  articles: NewsArticle[]
  onCreate: () => void
  onEdit: (article: NewsArticle) => void
  onArchive: (id: string) => void
}

export function NewsList({ articles, onCreate, onEdit, onArchive }: NewsListProps) {
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button
          onClick={onCreate}
          className="flex items-center gap-2 rounded-xl bg-nh-admin-primary px-4 py-2 text-sm text-white transition-all hover:bg-nh-admin-primary-hover"
        >
          <Plus className="h-4 w-4" /> New Article
        </button>
      </div>
      {articles.length === 0 ? (
        <div className="rounded-2xl border border-nh-admin-border bg-nh-admin-surface p-8 text-center">
          <p className="text-sm text-nh-admin-text-secondary">No news articles yet. Create one to appear on the home screen.</p>
        </div>
      ) : (
        articles.map((a) => (
          <div key={a.id} className="rounded-2xl border border-nh-admin-border bg-nh-admin-surface p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${a.isActive ? 'bg-nh-admin-emerald-bg text-nh-admin-success' : 'bg-nh-admin-border text-nh-admin-text-secondary'}`}>
                    {a.isActive ? 'Active' : 'Inactive'}
                  </span>
                  {a.isFeatured && <span className="rounded-full bg-nh-admin-primary-bg text-nh-admin-primary px-2 py-0.5 text-[10px] font-bold">Featured</span>}
                  <span className="rounded-full bg-nh-admin-border px-2 py-0.5 text-[10px] text-nh-admin-text-secondary">{a.category}</span>
                </div>
                <h3 className="text-sm font-bold text-nh-admin-text truncate">{a.title}</h3>
                {a.summary && <p className="text-xs text-nh-admin-text-secondary mt-1 line-clamp-2">{a.summary}</p>}
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button onClick={() => onEdit(a)} className="rounded-lg p-2 text-nh-admin-text-secondary hover:bg-nh-admin-border hover:text-white" title="Edit" aria-label={`Edit ${a.title}`}>
                  <Edit3 className="h-4 w-4" />
                </button>
                <button onClick={() => onArchive(a.id)} className="rounded-lg p-2 text-nh-admin-text-secondary hover:bg-nh-admin-danger-bg hover:text-red-400" title="Archive" aria-label={`Archive ${a.title}`}>
                  <Archive className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  )
}

interface NewsFieldsProps {
  newsForm: NewsFormData
  setNewsForm: (form: NewsFormData) => void
  isInvalidLocalDateInput: (value: string) => boolean
}

export function NewsFields({ newsForm, setNewsForm, isInvalidLocalDateInput }: NewsFieldsProps) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-nh-admin-text mb-1">Title *</label>
        <input type="text" value={newsForm.title} onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })}
          className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
      </div>
      <div>
        <label className="block text-xs font-medium text-nh-admin-text mb-1">Body *</label>
        <textarea value={newsForm.body} onChange={(e) => setNewsForm({ ...newsForm, body: e.target.value })} rows={4}
          className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
      </div>
      <div>
        <label className="block text-xs font-medium text-nh-admin-text mb-1">Summary</label>
        <textarea value={newsForm.summary} onChange={(e) => setNewsForm({ ...newsForm, summary: e.target.value })} rows={2}
          className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-nh-admin-text mb-1">Category</label>
          <select value={newsForm.category} onChange={(e) => setNewsForm({ ...newsForm, category: e.target.value })}
            className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border">
            {NEWS_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-nh-admin-text mb-1">Image URL</label>
          <input type="text" value={newsForm.imageUrl} onChange={(e) => setNewsForm({ ...newsForm, imageUrl: e.target.value })}
            className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex items-end gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={newsForm.isActive} onChange={(e) => setNewsForm({ ...newsForm, isActive: e.target.checked })}
              className="w-4 h-4 rounded" />
            <span className="text-sm text-nh-admin-text">Active</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={newsForm.isFeatured} onChange={(e) => setNewsForm({ ...newsForm, isFeatured: e.target.checked })}
              className="w-4 h-4 rounded" />
            <span className="text-sm text-nh-admin-text">Featured</span>
          </label>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-nh-admin-text mb-1">Publish Date</label>
          <input type="datetime-local" value={newsForm.publishedAt} onChange={(e) => setNewsForm({ ...newsForm, publishedAt: e.target.value })} aria-invalid={isInvalidLocalDateInput(newsForm.publishedAt) || undefined}
            className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
        </div>
        <div>
          <label className="block text-xs font-medium text-nh-admin-text mb-1">Expires At</label>
          <input type="datetime-local" value={newsForm.expiresAt} onChange={(e) => setNewsForm({ ...newsForm, expiresAt: e.target.value })} aria-invalid={isInvalidLocalDateInput(newsForm.expiresAt) || undefined}
            className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
        </div>
      </div>
    </div>
  )
}
