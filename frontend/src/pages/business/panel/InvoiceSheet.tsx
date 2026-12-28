import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { LANGUAGES, speak, useLanguage, type Language } from '../../../i18n'
import { panelUrl, useInvoice, usePanelChange } from '../../../services/businessPanel'
import { billedTo, STATUS } from './Invoices'
import { MAIN_BUTTON, PanelPage, PanelWait, Problem, SMALL_BUTTON, SureButton, useBusiness } from './PanelPage'

/** One invoice as a sheet to print or save as a PDF from the browser, which can write every script. Stands outside the app frame. */
export default function InvoiceSheet() {
  const business = useBusiness()
  const navigate = useNavigate()
  const id = useParams().invoiceId ?? ''
  const { t, language } = useLanguage()
  // A customer in Ontario most likely reads English, whatever the owner reads.
  const [paperLanguage, setPaperLanguage] = useState<Language>(language === 'fr' ? 'fr' : 'en')
  const answer = useInvoice(business, id)
  const change = usePanelChange(business)
  const back = `/business/${business}/invoices`
  const invoice = answer.data
  if (!invoice) return <div className="mx-auto min-h-dvh max-w-2xl bg-nh-bg"><PanelPage title={t('biz.invoice')} back={back}><PanelWait of={answer} /></PanelPage></div>
  const to = invoice.workspaceCustomer ?? invoice.customer
  const open = invoice.status === 'DRAFT' || invoice.status === 'SENT' || invoice.status === 'OVERDUE'
  const paper = speak(paperLanguage)
  const amount = (cents: number) => <bdi>{paper.money(cents / 100)}</bdi>
  return (
    <div className="mx-auto min-h-dvh max-w-2xl bg-nh-bg text-lg text-nh-text">
      <PanelPage title={t('biz.invoice')} back={back} onPaper={false}>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <b>{t(STATUS[invoice.status])}</b>
          <label className="flex items-center gap-2 text-base">{t('biz.invoiceLanguage')}
            <select value={paperLanguage} onChange={(event) => setPaperLanguage(event.target.value as Language)} className="min-h-11 rounded-xl border border-nh-border-elevated bg-nh-surface px-3 text-base text-nh-text">
              {Object.entries(LANGUAGES).map(([code, { name }]) => <option key={code} value={code}>{name}</option>)}
            </select>
          </label>
        </div>
        <article dir={paper.dir} lang={paper.language} aria-label={t('biz.invoice')} className="rounded-2xl border border-nh-border p-4 print:border-0 print:p-0">
          <h2 className="text-2xl font-extrabold">{paper.t('biz.invoice')}</h2>
          <p className="mb-5 text-base text-nh-text-secondary"><bdi>#{invoice.id.slice(-8).toUpperCase()}</bdi> · <bdi>{paper.fullDate(new Date(invoice.createdAt))}</bdi></p>
          <div className="mb-6 grid grid-cols-2 gap-4 break-words">
            <div><h3 className="text-base font-bold text-nh-text-secondary">{paper.t('biz.from')}</h3>{[invoice.workspace?.name, invoice.workspace?.address, invoice.workspace?.phone].filter(Boolean).map((part, index) => <p key={index}><bdi>{part}</bdi></p>)}</div>
            <div><h3 className="text-base font-bold text-nh-text-secondary">{paper.t('biz.billTo')}</h3>{[billedTo(invoice), to?.address, to?.phone, to?.email].filter(Boolean).map((part, index) => <p key={index}><bdi>{part}</bdi></p>)}</div>
          </div>
          <ul className="m-0 list-none border-t border-nh-border p-0">
            {invoice.lineItems.map((item, index) => (
              <li key={index} className="flex justify-between gap-4 border-b border-nh-border py-3">
                <span className="min-w-0"><bdi>{item.description}</bdi><span className="block text-base text-nh-text-secondary"><bdi>{paper.number(item.quantity)} × {paper.money(item.unitPrice / 100)}</bdi></span></span>
                <b className="shrink-0">{amount(item.quantity * item.unitPrice)}</b>
              </li>
            ))}
          </ul>
          {invoice.tax > 0 && <>
            <p className="mt-3 flex justify-between"><span>{paper.t('biz.subtotal')}</span>{amount(invoice.subtotal)}</p>
            <p className="flex justify-between"><span>{paper.t('biz.tax')}</span>{amount(invoice.tax)}</p>
          </>}
          <p className="mt-3 flex justify-between text-2xl font-extrabold"><span>{paper.t('biz.total')}</span>{amount(invoice.total)}</p>
          {invoice.notes && <p dir="auto" className="mt-5 whitespace-pre-line text-base">{invoice.notes}</p>}
        </article>
        <div className="mt-8 space-y-3 print:hidden">
          <button type="button" onClick={() => window.print()} className={MAIN_BUTTON}>{t('biz.print')}</button>
          <p className="text-base text-nh-text-secondary">{t('biz.sendNote')}</p>
          <div className="flex flex-wrap gap-2">
            {invoice.status === 'DRAFT' && <button type="button" disabled={change.isPending} onClick={() => change.mutate({ method: 'post', url: panelUrl.invoices(business, `/${id}/send`) })} className={SMALL_BUTTON}>{t('biz.markSent')}</button>}
            {(invoice.status === 'SENT' || invoice.status === 'OVERDUE') && <button type="button" disabled={change.isPending} onClick={() => change.mutate({ method: 'put', url: panelUrl.invoices(business, `/${id}/mark-paid`) })} className={SMALL_BUTTON}>{t('biz.markPaid')}</button>}
            {open && <SureButton label={t('biz.cancelInvoice')} question={t('biz.cancelSure')} disabled={change.isPending} onSure={() => change.mutate({ method: 'delete', url: panelUrl.invoices(business, `/${id}`) }, { onSuccess: () => navigate(back, { replace: true }) })} />}
          </div>
          <Problem>{change.isError && t('biz.failed')}</Problem>
        </div>
      </PanelPage>
    </div>
  )
}
