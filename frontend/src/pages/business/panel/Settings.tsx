import { useQuery } from '@tanstack/react-query'
import { ChevronRight, CircleDollarSign, Clock, Eye, FileCheck, UserCog, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage, type WordKey } from '../../../i18n'
import api from '../../../lib/api'
import { PanelPage, useBusiness } from './PanelPage'

interface Membership { id: string; isOwner: boolean; role: string }

/** One door to every setting of a business that the app can really change, for the person who may use it. */
export default function PanelSettings() {
  const business = useBusiness()
  const { t } = useLanguage()
  // The server decides; this only hides doors that would answer "forbidden". Unknown means hidden.
  const mine = useQuery({ queryKey: ['my-workspaces'], queryFn: async () => (await api.get<Membership[]>('/workspaces/me')).data })
  const membership = mine.data?.find(({ id }) => id === business)
  const owner = Boolean(membership?.isOwner)
  const manager = owner || membership?.role === 'admin'
  const team = Boolean(membership && membership.role !== 'client')
  // The documents page opens the first business this person owns, so the door shows only there.
  const documents = owner && mine.data?.find(({ isOwner }) => isOwner)?.id === business
  const doors: { to: string; label: WordKey; Icon: LucideIcon }[] = [
    ...(team ? [{ to: `/business/${business}/prices`, label: 'biz.prices' as const, Icon: CircleDollarSign }] : []),
    ...(manager ? [{ to: `/business/${business}/details`, label: 'biz.details' as const, Icon: Clock }] : []),
    ...(manager ? [{ to: `/business/${business}/staff`, label: 'biz.staff' as const, Icon: UserCog }] : []),
    ...(documents ? [{ to: '/profile/kyc', label: 'biz.documents' as const, Icon: FileCheck }] : []),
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
