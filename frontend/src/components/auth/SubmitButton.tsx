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
      className="group relative flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-nh-primary to-[#6b7cff] text-[15px] font-bold text-white shadow-[0_10px_30px_-10px_rgba(79,142,247,0.9)] transition-all hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:from-white/10 disabled:to-white/10 disabled:text-white/40 disabled:shadow-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nh-primary"
    >
      {loading ? (
        <>
          <Loader2 size={18} className="animate-spin" aria-hidden="true" /> {loadingText}
        </>
      ) : (
        <>
          {children}
          <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5 group-disabled:translate-x-0" aria-hidden="true" />
        </>
      )}
    </button>
  )
}

export function FormAlert({ message, tone = 'error' }: { message: string; tone?: 'error' | 'success' }) {
  const styles = tone === 'error'
    ? 'border-nh-danger/30 bg-nh-danger/10 text-[#ff8a8a]'
    : 'border-nh-success/30 bg-nh-success/10 text-[#6ee7a0]'
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-[14px] leading-relaxed ${styles}`}>
      {message}
    </p>
  )
}
