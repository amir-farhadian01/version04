import type { ReactNode } from 'react'

interface AsyncStateProps {
  children: ReactNode
  loading: boolean
  error?: string | null
  hasData: boolean
  isEmpty: boolean
  loadingLabel: string
  emptyTitle: string
  emptyDescription: string
  onRetry?: () => void
  retrying?: boolean
}

function RetryButton({ onRetry, retrying = false }: { onRetry?: () => void; retrying?: boolean }) {
  if (!onRetry) return null
  return <button type="button" onClick={onRetry} disabled={retrying} className="mt-2 rounded-lg border border-current bg-transparent px-3 py-1.5 text-xs font-semibold disabled:cursor-wait disabled:opacity-60">{retrying ? 'Retrying…' : 'Retry'}</button>
}

function ErrorState({ error, onRetry, retrying, compact = false }: { error: string; onRetry?: () => void; retrying?: boolean; compact?: boolean }) {
  return <div role="alert" className={compact ? 'mx-[14px] mb-2 rounded-[10px] bg-nh-danger/10 p-3 text-xs text-nh-danger' : 'm-[14px] rounded-[10px] bg-nh-danger/10 p-[14px] text-xs text-nh-danger'}><div>{error}</div><RetryButton onRetry={onRetry} retrying={retrying} /></div>
}

/** Consistent loading, error/retry, empty, success, and refreshing states for data regions. */
export function AsyncState({ children, loading, error, hasData, isEmpty, loadingLabel, emptyTitle, emptyDescription, onRetry, retrying = false }: AsyncStateProps) {
  if (loading && !hasData) {
    return <div role="status" aria-live="polite" className="p-10 text-center text-[13px] text-nh-text-muted">{loadingLabel}</div>
  }

  if (error && !hasData) return <ErrorState error={error} onRetry={onRetry} retrying={retrying} />

  if (isEmpty) {
    return <div className="p-10 text-center text-[13px] text-nh-text-muted"><div className="mb-1 font-semibold text-nh-text-secondary">{emptyTitle}</div><div>{emptyDescription}</div></div>
  }

  return <>
    {loading && <div role="status" aria-live="polite" className="px-[14px] pt-2 text-xs text-nh-text-muted">Refreshing…</div>}
    {error && <ErrorState error={error} onRetry={onRetry} retrying={retrying} compact />}
    {children}
  </>
}
