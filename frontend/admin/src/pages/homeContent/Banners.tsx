import { Archive, Edit3, Plus } from 'lucide-react'

export interface HomeBanner {
  id: string
  title: string
  subtitle: string | null
  imageUrl: string | null
  linkUrl: string | null
  isActive: boolean
  sortOrder: number
  startDate: string | null
  endDate: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface BannerFormData {
  title: string
  subtitle: string
  imageUrl: string
  linkUrl: string
  isActive: boolean
  sortOrder: number
  startDate: string
  endDate: string
}

interface BannerListProps {
  banners: HomeBanner[]
  onCreate: () => void
  onEdit: (banner: HomeBanner) => void
  onArchive: (id: string) => void
}

export function BannerList({ banners, onCreate, onEdit, onArchive }: BannerListProps) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-nh-admin-text-secondary">Create or edit promotional banners for the web home page. Turn off Active to hide a banner temporarily, or archive it to remove it from the list.</p>
      <div className="flex justify-end">
        <button
          onClick={onCreate}
          className="flex items-center gap-2 rounded-xl bg-nh-admin-primary px-4 py-2 text-sm text-white transition-all hover:bg-nh-admin-primary-hover"
        >
          <Plus className="h-4 w-4" /> New Banner
        </button>
      </div>
      {banners.length === 0 ? (
        <div className="rounded-2xl border border-nh-admin-border bg-nh-admin-surface p-8 text-center">
          <p className="text-sm text-nh-admin-text-secondary">No banners yet. Create one to appear on the home screen.</p>
        </div>
      ) : (
        banners.map((b) => (
          <div key={b.id} className="rounded-2xl border border-nh-admin-border bg-nh-admin-surface p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${b.isActive ? 'bg-nh-admin-emerald-bg text-nh-admin-success' : 'bg-nh-admin-border text-nh-admin-text-secondary'}`}>
                    {b.isActive ? 'Active' : 'Inactive'}
                  </span>
                  {b.archivedAt && (
                    <span className="rounded-full bg-nh-admin-danger-bg px-2 py-0.5 text-[10px] font-bold text-nh-admin-danger">Archived</span>
                  )}
                  <span className="text-[10px] text-nh-admin-text-muted">Order: {b.sortOrder}</span>
                </div>
                <h3 className="text-sm font-bold text-nh-admin-text truncate">{b.title}</h3>
                {b.subtitle && <p className="text-xs text-nh-admin-text-secondary mt-1">{b.subtitle}</p>}
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button onClick={() => onEdit(b)} className="rounded-lg p-2 text-nh-admin-text-secondary hover:bg-nh-admin-border hover:text-white" title="Edit" aria-label={`Edit ${b.title}`}>
                  <Edit3 className="h-4 w-4" />
                </button>
                <button onClick={() => onArchive(b.id)} className="rounded-lg p-2 text-nh-admin-text-secondary hover:bg-nh-admin-danger-bg hover:text-red-400" title="Archive" aria-label={`Archive ${b.title}`}>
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

interface BannerFieldsProps {
  bannerForm: BannerFormData
  setBannerForm: (form: BannerFormData) => void
  isInvalidLocalDateInput: (value: string) => boolean
}

export function BannerFields({ bannerForm, setBannerForm, isInvalidLocalDateInput }: BannerFieldsProps) {
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="banner-title" className="block text-xs font-medium text-nh-admin-text mb-1">Title *</label>
        <input id="banner-title" type="text" value={bannerForm.title} onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })}
          className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
      </div>
      <div>
        <label htmlFor="banner-subtitle" className="block text-xs font-medium text-nh-admin-text mb-1">Subtitle</label>
        <input id="banner-subtitle" type="text" value={bannerForm.subtitle} onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })}
          className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
      </div>
      <div>
        <label htmlFor="banner-image-url" className="block text-xs font-medium text-nh-admin-text mb-1">Image URL</label>
        <input id="banner-image-url" type="text" value={bannerForm.imageUrl} onChange={(e) => setBannerForm({ ...bannerForm, imageUrl: e.target.value })}
          className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
      </div>
      <div>
        <label htmlFor="banner-link-url" className="block text-xs font-medium text-nh-admin-text mb-1">Link URL</label>
        <input id="banner-link-url" type="text" value={bannerForm.linkUrl} onChange={(e) => setBannerForm({ ...bannerForm, linkUrl: e.target.value })}
          className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="banner-sort-order" className="block text-xs font-medium text-nh-admin-text mb-1">Sort Order</label>
          <input id="banner-sort-order" type="number" value={bannerForm.sortOrder} onChange={(e) => setBannerForm({ ...bannerForm, sortOrder: parseInt(e.target.value) || 0 })}
            className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={bannerForm.isActive} onChange={(e) => setBannerForm({ ...bannerForm, isActive: e.target.checked })}
              className="w-4 h-4 rounded" />
            <span className="text-sm text-nh-admin-text">Active</span>
          </label>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="banner-start-date" className="block text-xs font-medium text-nh-admin-text mb-1">Start Date</label>
          <input id="banner-start-date" type="datetime-local" value={bannerForm.startDate} onChange={(e) => setBannerForm({ ...bannerForm, startDate: e.target.value })} aria-invalid={isInvalidLocalDateInput(bannerForm.startDate) || undefined}
            className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
        </div>
        <div>
          <label htmlFor="banner-end-date" className="block text-xs font-medium text-nh-admin-text mb-1">End Date</label>
          <input id="banner-end-date" type="datetime-local" value={bannerForm.endDate} onChange={(e) => setBannerForm({ ...bannerForm, endDate: e.target.value })} aria-invalid={isInvalidLocalDateInput(bannerForm.endDate) || undefined}
            className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
        </div>
      </div>
    </div>
  )
}
