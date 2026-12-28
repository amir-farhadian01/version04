import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useLanguage, type WordKey } from '../../../i18n'
import { panelUrl, usePanel, usePanelChange, type Invoice, type PanelCustomer } from '../../../services/businessPanel'
import { Field, FIELD, MAIN_BUTTON, PanelPage, PanelWait, Problem, SMALL_BUTTON, useBusiness } from './PanelPage'

/** Ontario. A business that is not registered for it leaves it out. */
const HST = 0.13
interface Line { key: number; description: string; quantity: string; price: string }
const line = (key: number): Line => ({ key, description: '', quantity: '1', price: '' })
const cents = (price: string) => (/^\d{1,6}([.,]\d{1,2})?$/.test(price.trim()) ? Math.round(Number(price.trim().replace(',', '.')) * 100) : null)
const count = (quantity: string) => (/^[1-9]\d{0,3}$/.test(quantity.trim()) ? Number(quantity.trim()) : null)

export default function NewInvoice() {
  const business = useBusiness()
  const navigate = useNavigate()
  const { t, money, number } = useLanguage()
  const [params] = useSearchParams()
  const list = usePanel<{ customers: PanelCustomer[] }>(business, '/customers', { search: '' })
  const [customerId, setCustomerId] = useState(params.get('customer') ?? '')
  const [lines, setLines] = useState([line(0)])
  const [hst, setHst] = useState(false)
  const [notes, setNotes] = useState('')
  const [problem, setProblem] = useState<WordKey | null>(null)
  const save = usePanelChange<{ data: Invoice }>(business)

  const back = `/business/${business}/invoices`
  if (!list.data) return <PanelPage title={t('biz.newInvoice')} back={back}><PanelWait of={list} /></PanelPage>
  if (list.data.customers.length === 0) {
    return <PanelPage title={t('biz.newInvoice')} back={back}><p className="mb-3 text-lg text-nh-text">{t('biz.customerFirst')}</p><Link to={`/business/${business}/clients`} className={MAIN_BUTTON}>{t('biz.addCustomer')}</Link></PanelPage>
  }

  const subtotal = lines.reduce((sum, one) => sum + (cents(one.price) ?? 0) * (count(one.quantity) ?? 0), 0)
  const tax = hst ? Math.round(subtotal * HST) : 0
  const change = (key: number, part: Partial<Line>) => setLines(lines.map((one) => (one.key === key ? { ...one, ...part } : one)))

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const customer = list.data.customers.find((one) => one.id === customerId)
    const found: WordKey | null = !customer ? 'biz.chooseCustomer' : lines.some((one) => !one.description.trim()) ? 'biz.jobNeeded' : lines.some((one) => cents(one.price) === null || count(one.quantity) === null) ? 'biz.priceWrong' : null
    setProblem(found)
    if (found || !customer || save.isPending) return
    save.mutate({
      method: 'post',
      url: panelUrl.invoices(business),
      body: {
        [customer.from === 'own' ? 'workspaceCustomerId' : 'customerId']: customer.id,
        lineItems: lines.map((one) => ({ description: one.description.trim(), quantity: count(one.quantity), unitPrice: cents(one.price) })),
        tax,
        notes: notes.trim() || undefined,
      },
    }, { onSuccess: ({ data }) => navigate(`${back}/${data.id}`, { replace: true }) })
  }

  return (
    <PanelPage title={t('biz.newInvoice')} back={back}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <label className="block text-lg font-bold text-nh-text">{t('biz.customer')}
          <select value={customerId} onChange={(event) => setCustomerId(event.target.value)} className={`mt-1.5 font-normal ${FIELD}`}>
            <option value="">{t('biz.chooseCustomer')}</option>
            {list.data.customers.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        {lines.map((one, index) => (
          <fieldset key={one.key} className="m-0 space-y-3 rounded-2xl border border-nh-border p-4">
            <legend className="px-1 text-base font-bold text-nh-text-secondary">{t('biz.line', { n: number(index + 1) })}</legend>
            <Field label={t('biz.job')} dir="auto" maxLength={300} value={one.description} onChange={(event) => change(one.key, { description: event.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('biz.count')} inputMode="numeric" dir="ltr" value={one.quantity} onChange={(event) => change(one.key, { quantity: event.target.value })} />
              <Field label={t('biz.priceEach')} inputMode="decimal" dir="ltr" placeholder="0.00" value={one.price} onChange={(event) => change(one.key, { price: event.target.value })} />
            </div>
            {lines.length > 1 && <button type="button" onClick={() => setLines(lines.filter(({ key }) => key !== one.key))} className={SMALL_BUTTON}>{t('biz.remove')}</button>}
          </fieldset>
        ))}
        {lines.length < 20 && <button type="button" onClick={() => setLines([...lines, line(Math.max(...lines.map(({ key }) => key)) + 1)])} className={SMALL_BUTTON}>{t('biz.addLine')}</button>}
        <label className="flex min-h-12 items-center gap-3 text-lg text-nh-text"><input type="checkbox" checked={hst} onChange={(event) => setHst(event.target.checked)} className="h-6 w-6 shrink-0 accent-nh-primary" />{t('biz.hst', { percent: number(HST * 100) })}</label>
        <label className="block text-lg font-bold text-nh-text">{t('biz.invoiceNote')}<textarea rows={2} dir="auto" maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} className={`mt-1.5 font-normal ${FIELD}`} /></label>
        <p aria-live="polite" className="flex justify-between text-2xl font-extrabold text-nh-text"><span>{t('biz.total')}</span><bdi>{money((subtotal + tax) / 100)}</bdi></p>
        <Problem>{problem ? t(problem) : save.isError && t('biz.failed')}</Problem>
        <button type="submit" disabled={save.isPending} className={MAIN_BUTTON}>{t(save.isPending ? 'biz.saving' : 'biz.makeInvoice')}</button>
      </form>
    </PanelPage>
  )
}
