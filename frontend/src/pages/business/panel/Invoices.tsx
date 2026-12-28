import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage, type WordKey } from '../../../i18n'
import { useInvoices, type Invoice, type InvoiceStatus } from '../../../services/businessPanel'
import { MAIN_BUTTON, PanelPage, PanelWait, SMALL_BUTTON, useBusiness } from './PanelPage'

export const STATUS: Record<InvoiceStatus, WordKey> = { DRAFT: 'biz.draft', SENT: 'biz.sent', PAID: 'biz.paid', OVERDUE: 'biz.late', CANCELLED: 'biz.cancelled' }
export const billedTo = (invoice: Invoice) => invoice.workspaceCustomer?.name ?? invoice.customer?.displayName ?? invoice.customer?.email ?? ''

export default function PanelInvoices() {
  const business = useBusiness()
  const { t, money, date } = useLanguage()
  const [page, setPage] = useState(1)
  const list = useInvoices(business, page)
  return (
    <PanelPage title={t('biz.invoices')} back={`/business/${business}`}>
      <Link to={`/business/${business}/invoices/new`} className={`mb-3 ${MAIN_BUTTON}`}><Plus size={24} aria-hidden="true" />{t('biz.newInvoice')}</Link>
      {!list.data ? <PanelWait of={list} /> : list.data.data.length === 0 ? <p className="py-6 text-lg text-nh-text-secondary">{t('biz.noInvoices')}</p> : (
        <ul className="m-0 list-none p-0">
          {list.data.data.map((invoice) => (
            <li key={invoice.id} className="border-b border-nh-border">
              <Link to={`/business/${business}/invoices/${invoice.id}`} className="flex min-h-16 items-center justify-between gap-3 py-3 text-nh-text no-underline">
                <span className="min-w-0">
                  <span className="block text-xl font-bold"><bdi>{billedTo(invoice)}</bdi></span>
                  <span className="block text-base text-nh-text-secondary"><bdi>{date(new Date(invoice.createdAt))}</bdi> · <bdi className={invoice.status === 'PAID' ? 'font-bold text-nh-success' : 'font-bold'}>{t(STATUS[invoice.status])}</bdi></span>
                </span>
                <span className="shrink-0 text-xl font-bold"><bdi>{money(invoice.total / 100)}</bdi></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {list.data && list.data.total > list.data.pageSize && (
        <div className="mt-4 flex justify-between gap-2">
          <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className={SMALL_BUTTON}>{t('biz.newer')}</button>
          <button type="button" disabled={page * list.data.pageSize >= list.data.total} onClick={() => setPage(page + 1)} className={SMALL_BUTTON}>{t('biz.older')}</button>
        </div>
      )}
    </PanelPage>
  )
}
