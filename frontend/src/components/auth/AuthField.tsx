import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useLanguage } from '../../i18n'

interface AuthFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  label: string
  icon?: ReactNode
  hint?: ReactNode
  error?: string | null
  trailing?: ReactNode
}

export function AuthField({ label, icon, hint, error, trailing, id, ...input }: AuthFieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined
  return (
    <div>
      <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-semibold text-nh-text-secondary">{label}</label>
      <div
        className={`group flex items-center gap-3 rounded-xl border bg-nh-surface px-4 transition-all focus-within:border-nh-primary focus-within:ring-4 focus-within:ring-nh-primary/15 ${
          error ? 'border-nh-danger/70' : 'border-nh-border-elevated hover:border-nh-primary'
        }`}
      >
        {icon && <span className="text-nh-text-muted transition-colors group-focus-within:text-nh-primary" aria-hidden="true">{icon}</span>}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="h-12 min-w-0 flex-1 bg-transparent text-[15px] text-nh-text outline-none placeholder:text-nh-text-muted disabled:opacity-60"
          {...input}
        />
        {trailing}
      </div>
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="mt-1.5 text-[13px] text-nh-danger">{error}</p>
      ) : hint ? (
        <div id={`${inputId}-hint`} className="mt-1.5 text-[12px] text-nh-text-secondary">{hint}</div>
      ) : null}
    </div>
  )
}

/** 0–4 score from length and character variety (guidance only; the server enforces the minimum). */
export function passwordScore(password: string): number {
  if (!password) return 0
  let score = password.length >= 8 ? 1 : 0
  if (password.length >= 12) score++
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++
  return Math.min(score, 4)
}

const STRENGTH = [
  { label: 'auth.strength0', color: 'bg-nh-danger' },
  { label: 'auth.strength1', color: 'bg-nh-warning' },
  { label: 'auth.strength2', color: 'bg-nh-warning' },
  { label: 'auth.strength3', color: 'bg-nh-success' },
  { label: 'auth.strength4', color: 'bg-nh-success' },
] as const

export function PasswordField({ showStrength = false, ...props }: Omit<AuthFieldProps, 'type' | 'trailing'> & { showStrength?: boolean }) {
  const { t } = useLanguage()
  const [visible, setVisible] = useState(false)
  const value = typeof props.value === 'string' ? props.value : ''
  const score = passwordScore(value)
  const strength = STRENGTH[score]
  return (
    <AuthField
      {...props}
      type={visible ? 'text' : 'password'}
      dir={visible ? 'ltr' : undefined}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="-me-2 grid h-11 w-11 place-items-center rounded-lg text-nh-text-muted transition-colors hover:bg-nh-surface-elevated hover:text-nh-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-nh-primary"
          aria-label={t(visible ? 'auth.hide' : 'auth.show')}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      }
      hint={
        showStrength && value ? (
          <div className="flex items-center gap-3" aria-live="polite">
            <div className="flex flex-1 gap-1">
              {[1, 2, 3, 4].map((step) => (
                <span key={step} className={`h-1 flex-1 rounded-full transition-colors ${score >= step ? strength.color : 'bg-nh-border-elevated'}`} />
              ))}
            </div>
            <span className="min-w-20 text-end">{t(strength.label)}</span>
          </div>
        ) : (
          props.hint
        )
      }
    />
  )
}
