import { Link, useNavigate } from 'react-router-dom'
import { useLanguage } from '../../i18n'
import type { Workspace } from '../../services/myWorkspaces'

/** Always on top of the business pages: which mode, which business, and one tap back to the customer. */
export function BusinessModeBar({ businesses, current }: { businesses: Workspace[]; current: string }) {
  const { t, dir, language } = useLanguage()
  const navigate = useNavigate()
  const name = businesses.find(({ id }) => id === current)?.name
  return (
    <div dir={dir} lang={language} className="flex items-center justify-between gap-2 bg-nh-primary px-4 py-2 text-white print:hidden">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">{t('mode.business')}</p>
        {name && businesses.length > 1 ? (
          <select aria-label={t('mode.choose')} value={current} onChange={(event) => navigate(`/business/${event.target.value}`)}
            className="min-h-11 w-full max-w-full rounded-lg border-0 bg-nh-surface px-2 text-base font-bold text-nh-text">
            {businesses.map((business) => <option key={business.id} value={business.id}>{business.name}</option>)}
          </select>
        ) : name && <p className="truncate text-lg font-extrabold"><bdi>{name}</bdi></p>}
      </div>
      <Link to="/" className="flex min-h-11 shrink-0 items-center rounded-xl bg-nh-surface px-3 text-base font-bold text-nh-primary no-underline">{t('mode.customer')}</Link>
    </div>
  )
}
