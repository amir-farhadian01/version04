import { Archive, Edit3, Plus } from 'lucide-react'

export interface UtilityLink {
  id: string
  title: string
  url: string
  category: string
  iconUrl: string | null
  description: string | null
  commissionRate: number | null
  isActive: boolean
  sortOrder: number
  archivedAt: string | null
  _count?: { clicks: number }
}

export interface UtilityFormData {
  title: string
  url: string
  category: string
  iconUrl: string
  description: string
  commissionRate: string
  isActive: boolean
  sortOrder: number
}

const UTILITY_CATEGORIES = [
  { value: 'banks', label: 'Banks' },
  { value: 'insurance', label: 'Insurance' },
  { value: 'fuel', label: 'Fuel' },
  { value: 'government', label: 'Government' },
  { value: 'health', label: 'Health' },
  { value: 'transit', label: 'Transit' },
  { value: 'custom', label: 'Custom' },
]

interface UtilityListProps {
  links: UtilityLink[]
  onCreate: () => void
  onEdit: (link: UtilityLink) => void
  onArchive: (id: string) => void
}

export function UtilityList({ links, onCreate, onEdit, onArchive }: UtilityListProps) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-nh-admin-text-secondary">Add or edit links for the home page. Turn off Active to hide a link temporarily, or archive it to remove it from the list.</p>
      <div className="flex justify-end">
        <button
          onClick={onCreate}
          className="flex items-center gap-2 rounded-xl bg-nh-admin-primary px-4 py-2 text-sm text-white transition-all hover:bg-nh-admin-primary-hover"
        >
          <Plus className="h-4 w-4" /> New Link
        </button>
      </div>
      {links.length === 0 ? (
        <div className="rounded-2xl border border-nh-admin-border bg-nh-admin-surface p-8 text-center">
          <p className="text-sm text-nh-admin-text-secondary">No utility links yet.</p>
        </div>
      ) : (
        links.map((l) => (
          <div key={l.id} className="rounded-2xl border border-nh-admin-border bg-nh-admin-surface p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${l.isActive ? 'bg-nh-admin-emerald-bg text-nh-admin-success' : 'bg-nh-admin-border text-nh-admin-text-secondary'}`}>
                    {l.isActive ? 'Active' : 'Inactive'}
                  </span>
                  <span className="rounded-full bg-nh-admin-border px-2 py-0.5 text-[10px] text-nh-admin-text-secondary">{l.category}</span>
                  {l.commissionRate != null && (
                    <span className="text-[10px] text-nh-admin-text-muted">Commission: {l.commissionRate}%</span>
                  )}
                  {l._count?.clicks != null && (
                    <span className="text-[10px] text-nh-admin-text-muted">Clicks: {l._count.clicks}</span>
                  )}
                </div>
                <h3 className="text-sm font-bold text-nh-admin-text truncate">{l.title}</h3>
                <p className="text-xs text-nh-admin-text-secondary truncate mt-0.5">{l.url}</p>
                {l.description && <p className="text-xs text-nh-admin-text-muted mt-0.5">{l.description}</p>}
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button onClick={() => onEdit(l)} className="rounded-lg p-2 text-nh-admin-text-secondary hover:bg-nh-admin-border hover:text-white" title="Edit" aria-label={`Edit ${l.title}`}>
                  <Edit3 className="h-4 w-4" />
                </button>
                <button onClick={() => onArchive(l.id)} className="rounded-lg p-2 text-nh-admin-text-secondary hover:bg-nh-admin-danger-bg hover:text-red-400" title="Archive" aria-label={`Archive ${l.title}`}>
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

interface UtilityFieldsProps {
  utilityForm: UtilityFormData
  setUtilityForm: (form: UtilityFormData) => void
  isInvalidLocalDateInput: (value: string) => boolean
}

export function UtilityFields({ utilityForm, setUtilityForm, isInvalidLocalDateInput }: UtilityFieldsProps) {
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="utility-link-title" className="block text-xs font-medium text-nh-admin-text mb-1">Title *</label>
        <input id="utility-link-title" type="text" value={utilityForm.title} onChange={(e) => setUtilityForm({ ...utilityForm, title: e.target.value })}
          className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
      </div>
      <div>
        <label htmlFor="utility-link-url" className="block text-xs font-medium text-nh-admin-text mb-1">URL *</label>
        <input id="utility-link-url" type="text" value={utilityForm.url} onChange={(e) => setUtilityForm({ ...utilityForm, url: e.target.value })}
          className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="utility-link-category" className="block text-xs font-medium text-nh-admin-text mb-1">Category</label>
          <select id="utility-link-category" value={utilityForm.category} onChange={(e) => setUtilityForm({ ...utilityForm, category: e.target.value })}
            className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border">
            {UTILITY_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="utility-link-commission-rate" className="block text-xs font-medium text-nh-admin-text mb-1">Commission Rate (%)</label>
          <input id="utility-link-commission-rate" type="number" min="0" max="100" step="0.1" value={utilityForm.commissionRate} onChange={(e) => setUtilityForm({ ...utilityForm, commissionRate: e.target.value })}
            className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
        </div>
      </div>
      <div>
        <label htmlFor="utility-link-icon-url" className="block text-xs font-medium text-nh-admin-text mb-1">Icon URL</label>
        <input id="utility-link-icon-url" type="text" value={utilityForm.iconUrl} onChange={(e) => setUtilityForm({ ...utilityForm, iconUrl: e.target.value })}
          className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
      </div>
      <div>
        <label htmlFor="utility-link-description" className="block text-xs font-medium text-nh-admin-text mb-1">Description</label>
        <input id="utility-link-description" type="text" value={utilityForm.description} onChange={(e) => setUtilityForm({ ...utilityForm, description: e.target.value })}
          className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="utility-link-sort-order" className="block text-xs font-medium text-nh-admin-text mb-1">Sort Order</label>
          <input id="utility-link-sort-order" type="number" value={utilityForm.sortOrder} onChange={(e) => setUtilityForm({ ...utilityForm, sortOrder: parseInt(e.target.value) || 0 })}
            className="w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 py-2.5 text-sm text-nh-admin-text outline-none focus:border-nh-admin-primary-border" />
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={utilityForm.isActive} onChange={(e) => setUtilityForm({ ...utilityForm, isActive: e.target.checked })}
              className="w-4 h-4 rounded" />
            <span className="text-sm text-nh-admin-text">Active</span>
          </label>
        </div>
      </div>
    </div>
  )
}
