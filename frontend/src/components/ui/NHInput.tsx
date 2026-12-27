import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '../../lib/cn'

interface NHInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  icon?: ReactNode
}

/**
 * NHInput — NeighborHub base text input.
 * Dark surface with subtle border, primary focus ring, error state.
 */
export function NHInput({
  label,
  error,
  icon,
  className,
  id,
  'aria-describedby': describedBy,
  'aria-invalid': ariaInvalid,
  ...rest
}: NHInputProps) {
  const generatedId = useId()
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : `nh-input-${generatedId}`)
  const errorId = error ? `${inputId}-error` : undefined
  const ariaDescribedBy = [describedBy, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-nh-text-secondary">
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-nh-text-muted">
            {icon}
          </div>
        )}
        <input
          id={inputId}
          aria-invalid={error ? true : ariaInvalid}
          aria-describedby={ariaDescribedBy}
          className={cn(
            'w-full rounded-nh-input bg-nh-surface px-4 py-2.5 text-sm text-nh-text placeholder:text-nh-text-muted border border-nh-border transition-all duration-200',
            'focus:border-nh-primary focus:outline-none focus:ring-1 focus:ring-nh-primary',
            error && 'border-nh-danger focus:border-nh-danger focus:ring-nh-danger',
            icon && 'pl-10',
            className,
          )}
          {...rest}
        />
      </div>
      {error && <p id={errorId} className="text-xs text-nh-danger">{error}</p>}
    </div>
  )
}
