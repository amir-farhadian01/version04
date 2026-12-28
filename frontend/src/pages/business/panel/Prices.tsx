import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Minus, Plus } from 'lucide-react'
import { useLanguage, type WordKey } from '../../../i18n'
import api from '../../../lib/api'
import { apiErrorCode } from '../../../lib/apiError'
import { panelUrl, usePanel, usePanelChange, type PanelPrice } from '../../../services/businessPanel'
import { Field, FIELD, MAIN_BUTTON, PanelPage, PanelWait, Problem, SMALL_BUTTON, SureButton, useBusiness } from './PanelPage'

const STEP = 5
const dollars = (price: string) => (/^\d{1,6}([.,]\d{1,2})?$/.test(price.trim()) ? Number(price.trim().replace(',', '.')) : null)

/** Empty is allowed: `null`. `undefined` is not a length. */
const wholeMinutes = (text: string) => {
  if (!text.trim()) return null
  const minutes = Number(text)
  return Number.isInteger(minutes) && minutes >= 5 && minutes <= 1440 ? minutes : undefined
}

interface ServiceWords { name: string; description: string; minutes: string }

/** What customers read about a service on the page of the business. */
function ServiceWordsFields({ value, onChange }: { value: ServiceWords; onChange: (value: ServiceWords) => void }) {
  const { t } = useLanguage()
  return (
    <>
      <Field label={t('biz.serviceName')} dir="auto" maxLength={120} value={value.name} onChange={(event) => onChange({ ...value, name: event.target.value })} />
      <label className="block text-lg font-bold text-nh-text">{t('biz.about')}
        <textarea dir="auto" rows={3} maxLength={500} value={value.description} onChange={(event) => onChange({ ...value, description: event.target.value })} className={`mt-1.5 font-normal ${FIELD}`} />
      </label>
      <Field label={t('biz.minutesLong')} inputMode="numeric" dir="ltr" value={value.minutes} onChange={(event) => onChange({ ...value, minutes: event.target.value })} />
    </>
  )
}

const wordsProblem = ({ name, minutes }: ServiceWords): WordKey | null =>
  !name.trim() ? 'biz.serviceNameNeeded' : wholeMinutes(minutes) === undefined ? 'biz.minutesWrong' : null
const wordsBody = ({ name, description, minutes }: ServiceWords) => ({ name: name.trim(), description: description.trim() || null, durationMinutes: wholeMinutes(minutes) ?? null })

const saveProblem = (error: unknown): WordKey => (apiErrorCode(error) === 'NAME_TAKEN' ? 'biz.nameTaken' : 'biz.failed')

function ChangeService({ item, onDone }: { item: PanelPrice; onDone: () => void }) {
  const business = useBusiness()
  const { t } = useLanguage()
  const [words, setWords] = useState<ServiceWords>({ name: item.name, description: item.description ?? '', minutes: item.minutes ? String(item.minutes) : '' })
  const [problem, setProblem] = useState<WordKey | null>(null)
  const save = usePanelChange(business)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = wordsProblem(words)
    setProblem(found)
    if (!found && !save.isPending) save.mutate({ method: 'put', url: panelUrl.packages(business, item.id), body: wordsBody(words) }, { onSuccess: onDone })
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <ServiceWordsFields value={words} onChange={setWords} />
      <Problem>{problem ? t(problem) : save.isError && t(saveProblem(save.error))}</Problem>
      <button type="submit" disabled={save.isPending} className={MAIN_BUTTON}>{t(save.isPending ? 'biz.saving' : 'biz.save')}</button>
      <button type="button" onClick={onDone} className={`${SMALL_BUTTON} w-full justify-center`}>{t('biz.close')}</button>
    </form>
  )
}

function PriceCard({ item, rate }: { item: PanelPrice; rate: number }) {
  const business = useBusiness()
  const { t, money, number } = useLanguage()
  const [text, setText] = useState(String(item.price))
  const [changing, setChanging] = useState(false)
  const save = usePanelChange(business)
  const stop = usePanelChange(business)
  const price = dollars(text)
  // The same sum as the server, so that the numbers follow while the price changes.
  const fee = price === null ? null : Math.round(Math.round(price * 100) * rate) / 100
  const step = (by: number) => setText(String(Math.max(0, Math.round(((price ?? item.price) + by) * 100) / 100)))
  if (changing) return <li className="rounded-2xl border border-nh-border p-4"><ChangeService item={item} onDone={() => setChanging(false)} /></li>
  return (
    <li className="space-y-3 rounded-2xl border border-nh-border p-4 text-lg text-nh-text">
      <div>
        <h2 className="text-xl font-bold"><bdi>{item.name}</bdi></h2>
        {item.description && <p className="m-0 whitespace-pre-wrap break-words text-nh-text-secondary"><bdi>{item.description}</bdi></p>}
        {item.minutes && <p className="m-0 text-base text-nh-text-secondary">{t('biz.minutes', { n: number(item.minutes) })}</p>}
      </div>
      <div className="flex items-center gap-2">
        <button type="button" aria-label={t('biz.lower', { name: item.name })} onClick={() => step(-STEP)} className={SMALL_BUTTON}><Minus size={22} aria-hidden="true" /></button>
        <input aria-label={t('biz.priceOf', { name: item.name })} inputMode="decimal" dir="ltr" value={text} onChange={(event) => setText(event.target.value)} className={`${FIELD} min-w-0 text-center text-xl font-bold`} />
        <button type="button" aria-label={t('biz.raise', { name: item.name })} onClick={() => step(STEP)} className={SMALL_BUTTON}><Plus size={22} aria-hidden="true" /></button>
      </div>
      {price === null || fee === null ? <Problem>{t('biz.priceWrong')}</Problem> : <dl className="m-0 space-y-1">
        <div className="flex justify-between gap-3"><dt>{t('biz.fee', { percent: number(rate * 100) })}</dt><dd className="m-0"><bdi>{money(fee)}</bdi></dd></div>
        <div className="flex justify-between gap-3 font-bold text-nh-success"><dt>{t('biz.share')}</dt><dd className="m-0"><bdi>{money(price - fee)}</bdi></dd></div>
      </dl>}
      {price !== null && price !== item.price && <button type="button" disabled={save.isPending} onClick={() => save.mutate({ method: 'put', url: panelUrl.packages(business, item.id), body: { finalPrice: price } })} className={MAIN_BUTTON}>{t(save.isPending ? 'biz.saving' : 'biz.savePrice')}</button>}
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-label={t('biz.editService', { name: item.name })} onClick={() => setChanging(true)} className={SMALL_BUTTON}>{t('biz.edit')}</button>
        <SureButton label={t('biz.stopService')} question={t('biz.stopSure', { name: item.name })} disabled={stop.isPending} onSure={() => stop.mutate({ method: 'post', url: panelUrl.stopPackage(business, item.id) })} />
      </div>
      <Problem>{(save.isError || stop.isError) && t('biz.failed')}</Problem>
    </li>
  )
}

function ServiceForm({ onDone }: { onDone: () => void }) {
  const business = useBusiness()
  const { t } = useLanguage()
  const catalog = useQuery({
    queryKey: ['service-catalog', 'names'],
    queryFn: async () => {
      const { data } = await api.get<{ id: string; name: string }[] | { items: { id: string; name: string }[] }>('/service-catalog')
      return Array.isArray(data) ? data : data.items
    },
  })
  const [fields, setFields] = useState({ serviceCatalogId: '', price: '' })
  const [words, setWords] = useState<ServiceWords>({ name: '', description: '', minutes: '' })
  const [problem, setProblem] = useState<WordKey | null>(null)
  const save = usePanelChange(business)
  if (!catalog.data) return <PanelWait of={catalog} />
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const price = dollars(fields.price)
    const found: WordKey | null = !fields.serviceCatalogId ? 'biz.chooseKind' : wordsProblem(words) ?? (price === null ? 'biz.priceWrong' : null)
    setProblem(found)
    if (found || save.isPending) return
    save.mutate({ method: 'post', url: panelUrl.packages(business), body: { serviceCatalogId: fields.serviceCatalogId, ...wordsBody(words), finalPrice: price, bookingMode: 'inherit_from_catalog' } }, { onSuccess: onDone })
  }
  return (
    <form onSubmit={submit} noValidate className="mb-6 space-y-4 rounded-2xl border border-nh-border p-4">
      <label className="block text-lg font-bold text-nh-text">{t('biz.kind')}
        <select value={fields.serviceCatalogId} onChange={(event) => setFields({ ...fields, serviceCatalogId: event.target.value })} className={`mt-1.5 font-normal ${FIELD}`}>
          <option value="">{t('biz.chooseKind')}</option>
          {catalog.data.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <ServiceWordsFields value={words} onChange={setWords} />
      <Field label={t('biz.price')} inputMode="decimal" dir="ltr" placeholder="0.00" value={fields.price} onChange={(event) => setFields({ ...fields, price: event.target.value })} />
      <Problem>{problem ? t(problem) : save.isError && t(saveProblem(save.error))}</Problem>
      <button type="submit" disabled={save.isPending} className={MAIN_BUTTON}>{t(save.isPending ? 'biz.saving' : 'biz.save')}</button>
      <button type="button" onClick={onDone} className={`${SMALL_BUTTON} w-full justify-center`}>{t('biz.close')}</button>
    </form>
  )
}

export default function PanelPrices() {
  const business = useBusiness()
  const { t, number } = useLanguage()
  const [adding, setAdding] = useState(false)
  const answer = usePanel<{ rate: number; prices: PanelPrice[] }>(business, '/prices')
  return (
    <PanelPage title={t('biz.prices')} back={`/business/${business}`}>
      {!answer.data ? <PanelWait of={answer} /> : <>
        <p className="mb-5 text-lg text-nh-text-secondary">{t('biz.feeNote', { percent: number(answer.data.rate * 100) })}</p>
        {adding ? <ServiceForm onDone={() => setAdding(false)} /> : <button type="button" onClick={() => setAdding(true)} className={`mb-5 ${MAIN_BUTTON}`}><Plus size={24} aria-hidden="true" />{t('biz.addService')}</button>}
        {answer.data.prices.length === 0 && <p className="text-lg text-nh-text-secondary">{t('biz.noServices')}</p>}
        <ul className="m-0 list-none space-y-4 p-0">{answer.data.prices.map((item) => <PriceCard key={`${item.id}${item.price}`} item={item} rate={answer.data.rate} />)}</ul>
      </>}
    </PanelPage>
  )
}
