import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useLanguage } from '../../i18n'

/**
 * PageHeader — Consistent sticky header for pages that use SimpleLayout.
 *
 * Provides:
 * - Optional back button (← arrow)
 * - Centered title
 * - Optional right action slot
 *
 * Used by: SimpleLayout (auth, order wizard, order detail)
 * Visual style matches AppShell header.
 */
export interface PageHeaderProps {
  title?: string
  showBack?: boolean
  onBack?: () => void
  rightAction?: React.ReactNode
  /** Blue, when the page under it starts with a blue block. */
  onBlue?: boolean
}

export function PageHeader({ title, showBack, onBack, rightAction, onBlue }: PageHeaderProps) {
  const navigate = useNavigate()
  const { t } = useLanguage()

  const handleBack = onBack ?? (() => navigate(-1))

  return (
    <div className={`sticky top-0 z-50 shrink-0 ${onBlue ? 'bg-nh-primary text-white' : 'border-b border-nh-border bg-nh-bg text-nh-text'}`}>
      <div className="flex min-h-[60px] items-center justify-between px-3 py-2">
        {/* Left: Back button or spacer */}
        <div className="w-11">
          {showBack && (
            <button
              onClick={handleBack}
              className="flex items-center justify-center h-11 w-11 rounded-full hover:bg-black/10"
              aria-label={t('order.goBack')}
            >
              <ArrowLeft className="h-6 w-6 rtl:rotate-180" />
            </button>
          )}
        </div>

        {/* Center: Title */}
        <div className="min-w-0 flex-1 text-center">
          {title && (
            <h1 className="text-lg font-bold truncate">
              {title}
            </h1>
          )}
        </div>

        {/* Right: Action or spacer */}
        <div className="min-w-11 flex items-center justify-end">
          {rightAction}
        </div>
      </div>
    </div>
  )
}