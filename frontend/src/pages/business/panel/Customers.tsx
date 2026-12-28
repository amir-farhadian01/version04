import { useDeferredValue, useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage, type WordKey } from '../../../i18n'
import { panelUrl, usePanel, usePanelChange, type CustomerFields, type PanelCustomer } from '../../../services/businessPanel'
import { Field, FIELD, MAIN_BUTTON, PanelPage, PanelWait, Problem, SMALL_BUTTON, SureButton, useBusiness } from './PanelPage'

const EMPTY = { name: '', phone: '', email: '', address: '', note: '' }

function CustomerForm({ customer, onDone }: { customer?: PanelCustomer; onDone: () => void }) {
  const business = useBusiness()
  const { t } = useLanguage()
  const [fields, setFields] = useState(() => ({ ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((key) => [key, customer?.[key as keyof CustomerFields] ?? ''])) }))
  const [problem, setProblem] = useState<WordKey | null>(null)
  const save = usePanelChange(business)
  const field = (name: keyof typeof EMPTY) => ({ value: fields[name], onChange: (event: { target: { value: string } }) => setFields({ ...fields, [name]: event.target.value }) })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found: WordKey | null = !fields.name.trim() ? 'biz.nameNeeded' : fields.email.trim() && !/^\S+@\S+\.\S+$/.test(fields.email.trim()) ? 'biz.emailWrong' : null
    setProblem(found)
    if (found || save.isPending) return
    save.mutate({ method: customer ? 'put' : 'post', url: panelUrl.customers(business, customer?.id), body: fields }, { onSuccess: onDone })
  }

  return (
    <form onSubmit={submit} noValidate className="mb-6 space-y-4 rounded-2xl border border-nh-border p-4">
      <Field label={t('biz.name')} dir="auto" autoFocus maxLength={120} {...field('name')} />
      <Field label={t('biz.phone')} type="tel" dir="ltr" maxLength={40} {...field('phone')} />
      <Field label={t('biz.email')} type="email" dir="ltr" maxLength={200} {...field('email')} />
      <Field label={t('biz.address')} dir="auto" maxLength={300} {...field('address')} />
      <label className="block text-lg font-bold text-nh-text">{t('biz.note')}<textarea rows={2} dir="auto" maxLength={1000} className={`mt-1.5 font-normal ${FIELD}`} {...field('note')} /></label>
      <Problem>{problem ? t(problem) : save.isError && t('biz.failed')}</Problem>
      <button type="submit" disabled={save.isPending} className={MAIN_BUTTON}>{t(save.isPending ? 'biz.saving' : 'biz.save')}</button>
      <button type="button" onClick={onDone} className={`${SMALL_BUTTON} w-full justify-center`}>{t('biz.close')}</button>
    </form>
  )
}

function CustomerCard({ customer, canRemove }: { customer: PanelCustomer; canRemove: boolean }) {
  const business = useBusiness()
  const { t } = useLanguage()
  const [open, setOpen] = useState<'no' | 'more' | 'edit'>('no')
  const remove = usePanelChange(business)
  if (open === 'edit') return <li><CustomerForm customer={customer} onDone={() => setOpen('more')} /></li>
  const own = customer.from === 'own'
  return (
    <li className="border-b border-nh-border py-1">
      <button type="button" aria-expanded={open === 'more'} onClick={() => setOpen(open === 'no' ? 'more' : 'no')} className="block min-h-14 w-full border-0 bg-transparent py-2 text-start cursor-pointer">
        <span className="block text-xl font-bold text-nh-text"><bdi>{customer.name}</bdi></span>
        <span className="block text-base text-nh-text-secondary">{open === 'more' ? null : customer.phone ? <bdi dir="ltr">{customer.phone}</bdi> : customer.email && <bdi>{customer.email}</bdi>}{!own && <> <bdi className="font-bold text-nh-primary">{t('biz.fromApp')}</bdi></>}</span>
      </button>
      {open === 'more' && (
        <div className="space-y-2 pb-3 text-lg text-nh-text">
          {customer.phone && <p><a href={`tel:${customer.phone.replace(/[^\d+]/g, '')}`} dir="ltr" className="font-bold text-nh-primary">{customer.phone}</a></p>}
          {customer.email && <p className="break-words"><a href={`mailto:${customer.email}`} className="text-nh-primary"><bdi>{customer.email}</bdi></a></p>}
          {customer.address && <p><bdi>{customer.address}</bdi></p>}
          {customer.note && <p className="whitespace-pre-line text-nh-text-secondary" dir="auto">{customer.note}</p>}
          <div className="flex flex-wrap gap-2 pt-1">
            {own && <Link to={`/business/${business}/calendar?customer=${customer.id}`} className={SMALL_BUTTON}>{t('biz.addTime')}</Link>}
            <Link to={`/business/${business}/invoices/new?customer=${customer.id}`} className={SMALL_BUTTON}>{t('biz.newInvoice')}</Link>
            {own
              ? <button type="button" onClick={() => setOpen('edit')} className={SMALL_BUTTON}>{t('biz.edit')}</button>
              : <Link to={`/business/${business}/clients/${customer.id}`} className={SMALL_BUTTON}>{t('biz.orders')}</Link>}
            {own && canRemove && <SureButton label={t('biz.remove')} question={t('biz.removeSure', { name: customer.name })} disabled={remove.isPending}
              onSure={() => remove.mutate({ method: 'delete', url: panelUrl.customers(business, customer.id) })} />}
          </div>
          <Problem>{remove.isError && t('biz.failed')}</Problem>
        </div>
      )}
    </li>
  )
}

export default function PanelCustomers() {
  const business = useBusiness()
  const { t, dir } = useLanguage()
  const [search, setSearch] = useState('')
  const [adding, setAdding] = useState(false)
  const wanted = useDeferredValue(search.trim())
  const list = usePanel<{ customers: PanelCustomer[]; total: number; canRemove: boolean }>(business, '/customers', { search: wanted })
  return (
    <PanelPage title={t('biz.customers')} back={`/business/${business}`}>
      {adding ? <CustomerForm onDone={() => setAdding(false)} /> : <button type="button" onClick={() => setAdding(true)} className={`mb-5 ${MAIN_BUTTON}`}><Plus size={24} aria-hidden="true" />{t('biz.addCustomer')}</button>}
      <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} aria-label={t('biz.search')} placeholder={t('biz.search')} dir={search ? 'auto' : dir} maxLength={100} className={FIELD} />
      {!list.data ? <PanelWait of={list} /> : list.data.customers.length === 0
        ? <p className="py-6 text-lg text-nh-text-secondary">{t(wanted ? 'biz.notFound' : 'biz.noCustomers')}</p>
        : <ul className="m-0 mt-2 list-none p-0">{list.data.customers.map((customer) => <CustomerCard key={`${customer.from}${customer.id}`} customer={customer} canRemove={list.data.canRemove} />)}</ul>}
      {list.data && list.data.total > list.data.customers.length && <p className="py-3 text-base text-nh-text-secondary">{t('biz.moreCustomers')}</p>}
    </PanelPage>
  )
}
