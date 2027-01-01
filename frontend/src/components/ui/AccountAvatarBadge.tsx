import { Link } from 'react-router-dom'
import { useLanguage } from '../../i18n'
import { cn } from '../../lib/cn'
import type { User } from '../../store/authStore'

function initialsFromUser(u: Pick<User, 'firstName' | 'lastName' | 'email'>): string {
  const fn = u.firstName?.trim()
  const ln = u.lastName?.trim()
  if (fn && ln) return `${fn[0]!}${ln[0]!}`.toUpperCase()
  const em = u.email?.trim()
  if (em && em.length >= 2) return em.slice(0, 2).toUpperCase()
  return '?'
}

export interface AccountAvatarBadgeProps {
  user: User
  className?: string
  /** Pixel-ish size tier */
  size?: 'sm' | 'md'
}

/**
 * Circular framed account photo (or initials) for persistent top-bar identity.
 */
export function AccountAvatarBadge({ user, className, size = 'md' }: AccountAvatarBadgeProps) {
  const { t } = useLanguage()
  const href = '/profile'
  const label = [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || user.email
  const box = size === 'sm' ? 'h-9 w-9 min-h-9 min-w-9' : 'h-10 w-10 min-h-10 min-w-10'
  const textSize = size === 'sm' ? 'text-sm' : 'text-xs'

  return (
    <Link
      to={href}
      title={label}
      aria-label={t('nav.account', { name: label })}
      className={cn(
        'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-nh-border-elevated bg-nh-surface no-underline',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nh-text',
        className
      )}
    >
      {user.avatarUrl ? (
        <img
          src={user.avatarUrl}
          alt=""
          className={cn('rounded-full object-cover', box)}
        />
      ) : (
        <span
          className={cn(
            'flex items-center justify-center rounded-full font-bold text-nh-text bg-nh-surface',
            box,
            textSize
          )}
        >
          {initialsFromUser(user)}
        </span>
      )}
    </Link>
  )
}
