import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { LANGUAGES, useLanguage } from '../../../i18n'
import api from '../../../lib/api'
import { useBusinessDetails, useSaveDetails, type BusinessDetails, type DayHours } from '../../../services/businessPanel'
import { Field, FIELD, MAIN_BUTTON, PanelPage, PanelWait, Problem, useBusiness } from './PanelPage'
import { closesAfter } from '../../../lib/hours'

/** Monday first, as a week is read here. */
const WEEK = [1, 2, 3, 4, 5, 6, 0]

export default function PanelDetails() {
  const business = useBusiness()
  const { t } = useLanguage()
  const details = useBusinessDetails(business)
  const mine = useQuery({ queryKey: ['my-workspaces'], queryFn: async () => (await api.get<{ id: string; isOwner: boolean }[]>('/workspaces/me')).data })
  return (
    <PanelPage title={t('biz.details')} back={`/business/${business}/settings`}>
      {details.data && mine.data
        ? <DetailsForm key={business} business={business} saved={details.data} owner={Boolean(mine.data.find(({ id }) => id === business)?.isOwner)} />
        : <PanelWait of={details.isError || !mine.data ? (details.isError ? details : mine) : details} />}
    </PanelPage>
  )
}

/** Keeps what was typed: a failed save changes nothing on the screen. */
function DetailsForm({ business, saved, owner }: { business: string; saved: BusinessDetails; owner: boolean }) {
  const { t, language } = useLanguage()
  const save = useSaveDetails(business)
  const [words, setWords] = useState({ name: saved.name, about: saved.about ?? '', phone: saved.phone ?? '', address: saved.address ?? '' })
  const [week, setWeek] = useState<DayHours[]>(() => WEEK.map((dayOfWeek) =>
    saved.hours.find((day) => day.dayOfWeek === dayOfWeek) ?? { dayOfWeek, isOpen: false, openTime: '09:00', closeTime: '17:00' }))
  const [wrong, setWrong] = useState('')
  // 2023-01-01 was a Sunday.
  const dayName = (dayOfWeek: number) => new Date(Date.UTC(2023, 0, 1 + dayOfWeek)).toLocaleDateString(LANGUAGES[language].locale, { weekday: 'long', timeZone: 'UTC' })
  const change = (dayOfWeek: number, part: Partial<DayHours>) => {
    save.reset()
    setWeek((all) => all.map((day) => (day.dayOfWeek === dayOfWeek ? { ...day, ...part } : day)))
  }
  const word = (key: keyof typeof words) => ({
    value: words[key], disabled: !owner,
    onChange: (event: { target: { value: string } }) => { save.reset(); setWords((all) => ({ ...all, [key]: event.target.value })) },
  })

  const send = (event: FormEvent) => {
    event.preventDefault()
    if (owner && !words.name.trim()) return setWrong(t('biz.nameNeeded'))
    if (week.some((day) => day.isOpen && !closesAfter(day.openTime, day.closeTime))) return setWrong(t('biz.hoursWrong'))
    setWrong('')
    // An emptied time field of a closed day must not stop the save.
    save.mutate({ owner, ...words, hours: week.map((day) => ({ ...day, openTime: day.openTime || '09:00', closeTime: day.closeTime || '17:00' })) })
  }
  const code = (save.error as { response?: { data?: { code?: string } } } | null)?.response?.data?.code

  return (
    <form onSubmit={send} noValidate className="space-y-4">
      <Field label={t('biz.name')} {...word('name')} />
      <label className="block text-lg font-bold text-nh-text">
        {t('biz.aboutWords')}
        <textarea rows={3} {...word('about')} className={`mt-1.5 font-normal ${FIELD}`} />
      </label>
      <Field label={t('biz.phone')} type="tel" {...word('phone')} />
      <Field label={t('biz.address')} {...word('address')} />

      <h2 className="pt-2 text-2xl font-extrabold text-nh-text">{t('biz.openHours')}</h2>
      {week.map((day) => (
        <fieldset key={day.dayOfWeek} className="rounded-2xl border-0 bg-nh-surface-elevated p-3">
          <legend className="sr-only">{dayName(day.dayOfWeek)}</legend>
          <label className="flex min-h-11 items-center justify-between gap-3 text-lg font-bold text-nh-text">
            <span className="first-letter:uppercase">{dayName(day.dayOfWeek)}</span>
            <span className="flex items-center gap-2 text-base font-normal">
              {!day.isOpen && t('biz.closed')}
              <input type="checkbox" checked={day.isOpen} onChange={(event) => change(day.dayOfWeek, { isOpen: event.target.checked })} className="h-6 w-6" />
            </span>
          </label>
          {day.isOpen && (
            <div className="mt-1 grid grid-cols-2 gap-3">
              <Field label={t('biz.opens')} type="time" value={day.openTime} onChange={(event) => change(day.dayOfWeek, { openTime: event.target.value })} />
              <Field label={t('biz.closes')} type="time" value={day.closeTime} onChange={(event) => change(day.dayOfWeek, { closeTime: event.target.value })} />
            </div>
          )}
        </fieldset>
      ))}

      <Problem>{wrong || (save.isError ? t(code === 'VERIFIED_NAME' ? 'biz.nameVerified' : 'biz.failed') : '')}</Problem>
      {save.isSuccess && <p role="status" className="text-lg font-bold text-nh-text">{t('biz.saved')}</p>}
      <button type="submit" disabled={save.isPending} className={MAIN_BUTTON}>{t(save.isPending ? 'biz.saving' : 'biz.save')}</button>
    </form>
  )
}
