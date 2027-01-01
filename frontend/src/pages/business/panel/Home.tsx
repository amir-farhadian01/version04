import { CalendarDays, ChevronRight, CircleDollarSign, Inbox, ReceiptText, Settings, Users, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage, type WordKey } from '../../../i18n'
import { usePanel, type PanelHome } from '../../../services/businessPanel'
import { AppointmentRow } from './Calendar'
import { PanelPage, PanelWait, useBusiness } from './PanelPage'

export default function PanelHomePage() {
  const business = useBusiness()
  const { t, number, money } = useLanguage()
  const home = usePanel<PanelHome>(business, '')
  if (!home.data) return <PanelPage title={t('biz.title')}><PanelWait of={home} /></PanelPage>
  const { name, next, unpaid, requests } = home.data
  const doors: { to: string; label: WordKey; Icon: LucideIcon; note?: string }[] = [
    { to: 'clients', label: 'biz.customers', Icon: Users },
    { to: 'calendar', label: 'biz.calendar', Icon: CalendarDays },
    { to: 'invoices', label: 'biz.invoices', Icon: ReceiptText, note: unpaid.count > 0 ? t('biz.unpaid', { n: number(unpaid.count), sum: money(unpaid.cents / 100) }) : undefined },
    { to: 'prices', label: 'biz.prices', Icon: CircleDollarSign },
    { to: 'messages', label: 'biz.requests', Icon: Inbox, note: requests > 0 ? t('biz.waiting', { n: number(requests) }) : undefined },
    { to: 'settings', label: 'biz.settings', Icon: Settings },
  ]
  return (
    <PanelPage title={name}>
      <section aria-labelledby="panel-next" className="mb-6">
        <h2 id="panel-next" className="text-lg font-bold text-nh-text-secondary">{t('biz.next')}</h2>
        {next ? <ul className="m-0 list-none p-0"><AppointmentRow appointment={next} withDay /></ul> : <p className="mt-1 text-lg text-nh-text">{t('biz.nothingNext')}</p>}
      </section>
      <nav aria-label={t('biz.title')} className="space-y-3">
        {doors.map(({ to, label, Icon, note }) => (
          <Link key={to} to={`/business/${business}/${to}`} className="flex min-h-[76px] items-center gap-4 rounded-2xl bg-nh-surface-elevated px-4 py-3 text-nh-text no-underline">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-nh-primary text-white"><Icon size={26} aria-hidden="true" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-xl font-bold">{t(label)}</span>
              {note && <span className="block text-base font-bold text-nh-primary">{note}</span>}
            </span>
            <ChevronRight size={24} aria-hidden="true" className="shrink-0 rtl:rotate-180" />
          </Link>
        ))}
      </nav>
    </PanelPage>
  )
}
