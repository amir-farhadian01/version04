import { CalendarDays, CircleDollarSign, Inbox, ReceiptText, Settings, Users, type LucideIcon } from 'lucide-react'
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
  // A waiting request is work that can be lost: it moves to the top and fills the row.
  if (requests > 0) doors.unshift(...doors.splice(doors.findIndex(({ to }) => to === 'messages'), 1))
  return (
    <PanelPage title={name}>
      <section aria-labelledby="panel-next" className="mb-5 rounded-2xl border border-nh-border p-4">
        <h2 id="panel-next" className="text-base font-bold text-nh-text-secondary">{t('biz.next')}</h2>
        {next ? <ul className="m-0 list-none p-0"><AppointmentRow appointment={next} withDay /></ul> : <p className="mt-1 text-lg text-nh-text">{t('biz.nothingNext')}</p>}
      </section>
      <nav aria-label={t('biz.title')} className={`grid grid-cols-2 gap-3 ${requests > 0 ? '[&>a:last-child]:col-span-2' : ''}`}>
        {doors.map(({ to, label, Icon, note }) => {
          const urgent = to === 'messages' && requests > 0
          return (
            <Link key={to} to={`/business/${business}/${to}`} className={`flex min-h-[112px] min-w-0 flex-col justify-between gap-3 rounded-2xl p-4 no-underline ${urgent ? 'col-span-2 bg-nh-primary text-white' : 'bg-nh-surface-elevated text-nh-text'}`}>
              <Icon size={28} aria-hidden="true" className={urgent ? '' : 'text-nh-primary'} />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                <span className="block text-lg font-bold leading-snug">{t(label)}</span>
                {note && <span className={`block text-base font-bold ${urgent ? '' : 'text-nh-primary'}`}>{note}</span>}
              </span>
            </Link>
          )
        })}
      </nav>
    </PanelPage>
  )
}
