import { useMemo, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { neighbourhoodTime, useLanguage, type WordKey } from '../../../i18n'
import { apiErrorCode } from '../../../lib/apiError'
import { panelUrl, usePanel, usePanelChange, type Appointment, type PanelCustomer } from '../../../services/businessPanel'
import { Field, FIELD, MAIN_BUTTON, PanelPage, PanelWait, Problem, SMALL_BUTTON, SureButton, useBusiness } from './PanelPage'

const LENGTHS = [30, 60, 90, 120, 180, 240, 480]
const DAY = 24 * 3_600_000

export function AppointmentRow({ appointment, withDay = false }: { appointment: Appointment; withDay?: boolean }) {
  const business = useBusiness()
  const { t, time, dayTime } = useLanguage()
  const remove = usePanelChange(business)
  const start = new Date(appointment.startAt)
  return (
    <li className="border-b border-nh-border py-3 text-lg text-nh-text">
      <p className="font-bold text-nh-primary first-letter:uppercase"><bdi>{withDay ? dayTime(start) : time(start)}</bdi>{!withDay && appointment.endAt && <> – <bdi>{time(new Date(appointment.endAt))}</bdi></>}</p>
      <p className="text-xl font-bold"><bdi>{appointment.customer}</bdi></p>
      <p><bdi>{appointment.job}</bdi></p>
      {appointment.address && <p className="text-base text-nh-text-secondary"><bdi>{appointment.address}</bdi></p>}
      {appointment.phone && <p className="text-base"><a href={`tel:${appointment.phone.replace(/[^\d+]/g, '')}`} dir="ltr" className="font-bold text-nh-primary">{appointment.phone}</a></p>}
      {!withDay && <div className="mt-2">
        {appointment.from === 'app'
          ? <Link to={`/orders/${appointment.id}`} className={SMALL_BUTTON}>{t('biz.openBooking')}</Link>
          : appointment.canRemove && <SureButton label={t('biz.remove')} question={t('biz.removeTimeSure')} disabled={remove.isPending} onSure={() => remove.mutate({ method: 'delete', url: panelUrl.appointments(business, appointment.id) })} />}
        <Problem>{remove.isError && t('biz.failed')}</Problem>
      </div>}
    </li>
  )
}

function AppointmentForm({ customer, onDone }: { customer: string; onDone: (at?: Date) => void }) {
  const business = useBusiness()
  const { t, number } = useLanguage()
  const list = usePanel<{ customers: PanelCustomer[] }>(business, '/customers', { search: '' })
  const own = list.data?.customers.filter((one) => one.from === 'own') ?? []
  const [fields, setFields] = useState({ customerId: customer, job: '', at: '', minutes: 60 })
  const [problem, setProblem] = useState<WordKey | null>(null)
  const save = usePanelChange(business)
  if (!list.data) return <PanelWait of={list} />
  if (own.length === 0) {
    return <div className="mb-6 rounded-2xl border border-nh-border p-4"><p className="mb-3 text-lg text-nh-text">{t('biz.customerFirst')}</p><Link to={`/business/${business}/clients`} className={MAIN_BUTTON}>{t('biz.addCustomer')}</Link></div>
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const at = neighbourhoodTime(fields.at)
    const found: WordKey | null = !fields.customerId ? 'biz.chooseCustomer' : !fields.job.trim() ? 'biz.jobNeeded' : Number.isNaN(at.getTime()) ? 'biz.timeNeeded' : null
    setProblem(found)
    if (found || save.isPending) return
    save.mutate(
      { method: 'post', url: panelUrl.appointments(business), body: { customerId: fields.customerId, job: fields.job.trim(), startAt: at.toISOString(), minutes: fields.minutes } },
      { onSuccess: () => onDone(at) },
    )
  }

  return (
    <form onSubmit={submit} noValidate className="mb-6 space-y-4 rounded-2xl border border-nh-border p-4">
      <label className="block text-lg font-bold text-nh-text">{t('biz.customer')}
        <select value={fields.customerId} onChange={(event) => setFields({ ...fields, customerId: event.target.value })} className={`mt-1.5 font-normal ${FIELD}`}>
          <option value="">{t('biz.chooseCustomer')}</option>
          {own.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <Field label={t('biz.job')} dir="auto" maxLength={200} value={fields.job} onChange={(event) => setFields({ ...fields, job: event.target.value })} />
      <Field label={t('biz.when')} type="datetime-local" value={fields.at} onChange={(event) => setFields({ ...fields, at: event.target.value })} />
      <label className="block text-lg font-bold text-nh-text">{t('biz.length')}
        <select value={fields.minutes} onChange={(event) => setFields({ ...fields, minutes: Number(event.target.value) })} className={`mt-1.5 font-normal ${FIELD}`}>
          {LENGTHS.map((minutes) => <option key={minutes} value={minutes}>{minutes < 60 ? t('biz.minutes', { n: number(minutes) }) : t('biz.hours', { n: number(minutes / 60, minutes % 60 ? 1 : 0) })}</option>)}
        </select>
      </label>
      <Problem>{problem ? t(problem) : save.isError && t(apiErrorCode(save.error) === 'TIME_TAKEN' ? 'biz.timeTaken' : 'biz.failed')}</Problem>
      <button type="submit" disabled={save.isPending} className={MAIN_BUTTON}>{t(save.isPending ? 'biz.saving' : 'biz.save')}</button>
      <button type="button" onClick={() => onDone()} className={`${SMALL_BUTTON} w-full justify-center`}>{t('biz.close')}</button>
    </form>
  )
}

/** Days are written as 2027-01-05, and start at midnight of the neighbourhood. */
const plusDays = (day: string, days: number) => new Date(Date.parse(`${day}T12:00Z`) + days * DAY).toISOString().slice(0, 10)
const startOf = (day: string) => neighbourhoodTime(`${day}T00:00`)

export default function PanelCalendar() {
  const business = useBusiness()
  const { t, day, dayKey, date } = useLanguage()
  const [params, setParams] = useSearchParams()
  const customer = params.get('customer') ?? ''
  const [adding, setAdding] = useState(customer !== '')
  const [first, setFirst] = useState(() => dayKey(new Date()))
  const list = usePanel<Appointment[]>(business, '/calendar', { from: startOf(first).toISOString(), to: startOf(plusDays(first, 7)).toISOString() })
  const days = useMemo(() => {
    const found = new Map<string, Appointment[]>()
    for (const one of list.data ?? []) {
      const of = dayKey(new Date(one.startAt))
      found.set(of, [...(found.get(of) ?? []), one])
    }
    return [...found.values()]
  }, [list.data, dayKey])
  const done = (at?: Date) => {
    setAdding(false)
    setParams({}, { replace: true })
    const day = at && dayKey(at)
    if (day && (day < first || day >= plusDays(first, 7))) setFirst(day)
  }
  return (
    <PanelPage title={t('biz.calendar')} back={`/business/${business}`}>
      {adding ? <AppointmentForm customer={customer} onDone={done} /> : <button type="button" onClick={() => setAdding(true)} className={`mb-5 ${MAIN_BUTTON}`}><Plus size={24} aria-hidden="true" />{t('biz.addTime')}</button>}
      <div className="flex items-center justify-between gap-2">
        <button type="button" aria-label={t('biz.weekBefore')} onClick={() => setFirst(plusDays(first, -7))} className={SMALL_BUTTON}><ChevronLeft size={22} aria-hidden="true" className="rtl:rotate-180" /></button>
        <p aria-live="polite" className="text-center text-lg font-bold text-nh-text"><bdi>{date(startOf(first))}</bdi> – <bdi>{date(startOf(plusDays(first, 6)))}</bdi></p>
        <button type="button" aria-label={t('biz.weekAfter')} onClick={() => setFirst(plusDays(first, 7))} className={SMALL_BUTTON}><ChevronRight size={22} aria-hidden="true" className="rtl:rotate-180" /></button>
      </div>
      {!list.data ? <PanelWait of={list} /> : days.length === 0 ? <p className="py-6 text-lg text-nh-text-secondary">{t('biz.noTimes')}</p> : days.map((appointments) => (
        <section key={appointments[0].startAt} className="mt-6">
          <h2 className="text-xl font-extrabold text-nh-text first-letter:uppercase">{day(new Date(appointments[0].startAt))}</h2>
          <ul className="m-0 list-none p-0">{appointments.map((one) => <AppointmentRow key={one.id} appointment={one} />)}</ul>
        </section>
      ))}
    </PanelPage>
  )
}
