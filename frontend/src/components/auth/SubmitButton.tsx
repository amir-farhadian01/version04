import type { ReactNode } from 'react'
import { ArrowRight, Loader2 } from 'lucide-react'

export function SubmitButton({ loading, disabled, children, loadingText }: {
  loading: boolean
  disabled?: boolean
  children: ReactNode
  loadingText: string
}) {
  return (
    <button
      type="submit"
      disabled={loading || disabled}
      className="group relative flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-nh-btn bg-nh-primary text-base font-bold text-white transition-colors hover:bg-nh-primary-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nh-primary"
    >
      {loading ? (
        <>
          <Loader2 size={18} className="animate-spin" aria-hidden="true" /> {loadingText}
        </>
      ) : (
        <>
          {children}
          <ArrowRight size={18} className="transition-transform rtl:rotate-180 group-hover:translate-x-0.5 group-disabled:translate-x-0" aria-hidden="true" />
        </>
      )}
    </button>
  )
}

export function FormAlert({ message, tone = 'error' }: { message: string; tone?: 'error' | 'success' }) {
  const styles = tone === 'error'
    ? 'border-nh-danger/30 bg-nh-danger/10 text-nh-danger'
    : 'border-nh-success/30 bg-nh-success/10 text-nh-success'
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-[14px] leading-relaxed ${styles}`}>
      {message}
    </p>
  )
}
