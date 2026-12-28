import { useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useLanguage } from '../../../i18n'

export const FIELD = 'w-full rounded-xl border border-nh-border-elevated bg-nh-surface px-4 py-3 text-lg text-nh-text placeholder:text-nh-text-secondary'
export const MAIN_BUTTON = 'flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-0 bg-nh-primary px-5 text-lg font-bold text-white no-underline cursor-pointer disabled:opacity-60'
export const SMALL_BUTTON = 'inline-flex min-h-11 items-center gap-2 rounded-xl border-0 bg-nh-surface-elevated px-4 text-base font-bold text-nh-text no-underline cursor-pointer disabled:opacity-60'

export function useBusiness() {
  return useParams<{ workspaceId: string }>().workspaceId ?? ''
}

/** The frame of every page of the simple business panel. `onPaper` false: the title is not printed. */
export function PanelPage({ title, back, onPaper = true, children }: { title: string; back?: string; onPaper?: boolean; children: ReactNode }) {
  const { t, dir, language } = useLanguage()
  return (
    <div dir={dir} lang={language} className="px-5 py-6">
      {back && (
        <Link to={back} className="mb-2 inline-flex min-h-11 items-center gap-2 text-base font-bold text-nh-primary no-underline print:hidden">
          <ArrowLeft size={20} aria-hidden="true" className="rtl:rotate-180" />{t('biz.back')}
        </Link>
      )}
      <h1 className={`mb-5 text-3xl font-extrabold leading-tight text-nh-text ${onPaper ? '' : 'print:hidden'}`}><bdi>{title}</bdi></h1>
      {children}
    </div>
  )
}

interface Answer { isPending: boolean; isError: boolean; refetch: () => unknown }

/** Loading, and a failure that can be tried again. An empty list is never shown for a failure. */
export function PanelWait({ of }: { of: Answer }) {
  const { t } = useLanguage()
  if (of.isPending) return <p role="status" className="py-6 text-lg text-nh-text-secondary">{t('biz.loading')}</p>
  return (
    <div role="alert" className="py-6 text-lg text-nh-text">
      <p className="mb-3">{t('biz.failed')}</p>
      <button type="button" onClick={() => void of.refetch()} className={SMALL_BUTTON}>{t('biz.retry')}</button>
    </div>
  )
}

export function Problem({ children }: { children: ReactNode }) {
  return children ? <p role="alert" className="text-base font-bold text-nh-danger">{children}</p> : null
}

export function Field({ label, ...input }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-lg font-bold text-nh-text">
      {label}
      <input {...input} className={`mt-1.5 font-normal ${FIELD}`} />
    </label>
  )
}

/** A step that asks once more before it is done. */
export function SureButton({ label, question, keep, onSure, disabled }: { label: string; question: string; keep?: string; onSure: () => void; disabled?: boolean }) {
  const { t } = useLanguage()
  const [asking, setAsking] = useState(false)
  if (!asking) return <button type="button" disabled={disabled} onClick={() => setAsking(true)} className={SMALL_BUTTON}>{label}</button>
  return (
    <div role="group" aria-label={question} className="w-full rounded-xl bg-nh-surface-elevated p-3">
      <p className="mb-2 text-base text-nh-text">{question}</p>
      <div className="flex gap-2">
        <button type="button" autoFocus disabled={disabled} onClick={() => { setAsking(false); onSure() }} className="min-h-11 rounded-xl border-0 bg-nh-danger px-4 text-base font-bold text-white cursor-pointer">{label}</button>
        <button type="button" onClick={() => setAsking(false)} className="min-h-11 rounded-xl border-0 bg-nh-bg px-4 text-base font-bold text-nh-text cursor-pointer">{keep ?? t('biz.keep')}</button>
      </div>
    </div>
  )
}
