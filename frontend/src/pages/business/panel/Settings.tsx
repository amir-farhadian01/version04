import { ChevronRight, CircleDollarSign, Eye, FileCheck, UserCog, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage, type WordKey } from '../../../i18n'
import { PanelPage, useBusiness } from './PanelPage'

/** One door to every setting of a business that the app can really change. */
export default function PanelSettings() {
  const business = useBusiness()
  const { t } = useLanguage()
  const doors: { to: string; label: WordKey; Icon: LucideIcon }[] = [
    { to: `/business/${business}/prices`, label: 'biz.prices', Icon: CircleDollarSign },
    { to: `/business/${business}/staff`, label: 'biz.staff', Icon: UserCog },
    { to: '/profile/kyc', label: 'biz.documents', Icon: FileCheck },
    { to: `/biz/${business}`, label: 'biz.publicPage', Icon: Eye },
  ]
  return (
    <PanelPage title={t('biz.settings')} back={`/business/${business}`}>
      <nav aria-label={t('biz.settings')} className="space-y-3">
        {doors.map(({ to, label, Icon }) => (
          <Link key={to} to={to} className="flex min-h-[76px] items-center gap-4 rounded-2xl bg-nh-surface-elevated px-4 py-3 text-nh-text no-underline">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-nh-primary text-white"><Icon size={26} aria-hidden="true" /></span>
            <span className="min-w-0 flex-1 text-xl font-bold">{t(label)}</span>
            <ChevronRight size={24} aria-hidden="true" className="shrink-0 rtl:rotate-180" />
          </Link>
        ))}
      </nav>
    </PanelPage>
  )
}
