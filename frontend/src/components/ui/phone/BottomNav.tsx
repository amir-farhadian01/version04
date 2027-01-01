import { createContext, useContext } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '../../../i18n'
import { useAuthStore } from '../../../store/authStore'
import { cn } from '../../../lib/cn'

interface NavItem {
  id: string
  label: string
  active?: boolean
  isBiz?: boolean
  /** The one main action of the bar, drawn as a filled circle. */
  main?: boolean
  icon: React.ReactNode
  onClick?: () => void
}

interface BottomNavProps {
  items: NavItem[]
  /**
   * Marks the shell-owned persistent instance rendered by AppShell.
   * When the shell nav ownership context is active, only the instance
   * marked with this prop renders; page-rendered copies inside the shell
   * suppress themselves so exactly one bar is visible.
   */
  isShellOwned?: boolean
}

/**
 * Shell nav ownership contract (SHELL-NAV-001).
 *
 * AppShell owns the single persistent floating BottomNav and marks its whole
 * subtree (including routed page content) via ShellNavOwnershipProvider.
 * Page-rendered <BottomNav> copies inside the shell render null so only the
 * shell-owned bar is visible; BottomNav used outside the shell (standalone
 * pages) is unaffected and renders normally. No DOM mutation or global CSS
 * hiding is involved.
 */
const ShellNavOwnershipContext = createContext(false)

export function ShellNavOwnershipProvider({ children }: { children: React.ReactNode }) {
  return (
    <ShellNavOwnershipContext.Provider value={true}>
      {children}
    </ShellNavOwnershipContext.Provider>
  )
}

export function BottomNav({ items, isShellOwned = false }: BottomNavProps) {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { t } = useLanguage()
  const shellOwnsNav = useContext(ShellNavOwnershipContext)

  // Page-owned duplicate inside the shell: the shell already renders the one
  // persistent bar, so suppress this copy. Standalone usage (outside the
  // shell) still renders normally.
  if (shellOwnsNav && !isShellOwned) {
    return null
  }

  // Business roles: provider, owner, platform_admin, developer, support, finance
  const hasBizRole = user?.roles?.some((role) =>
    ['provider', 'owner', 'platform_admin', 'developer', 'support', 'finance'].includes(role.toLowerCase())
  )

  // Filter items: show business/dashboard items only if user has a business role
  const filteredItems = items.filter((item) => {
    if (item.isBiz || item.id === 'dash' || item.id === 'biz') {
      return hasBizRole
    }
    return true
  })

  const handleNav = (item: NavItem) => {
    if (item.onClick) {
      item.onClick()
      return
    }

    switch (item.id) {
      case 'home':
        navigate('/')
        break
      case 'social':
        navigate('/explorer')
        break
      case 'activity':
        navigate('/app/activity')
        break
      case 'orders':
        navigate('/app/orders')
        break
      case 'profile':
        navigate('/app/profile')
        break
      case 'biz':
      case 'dash':
        if (user?.companyId) {
          navigate(`/business/${user.companyId}`)
        } else {
          navigate('/business/default')
        }
        break
      default:
        break
    }
  }

  const getIconFill = (item: NavItem): string => {
    if (item.active) return 'var(--nh-primary)'
    return 'var(--nh-text-muted)'
  }

  const getLabelColor = (item: NavItem): string => {
    if (item.active) return 'text-nh-primary'
    return 'text-nh-text-muted'
  }

  return (
    <nav className={isShellOwned ? undefined : 'px-10 pb-6'} aria-label={t('nav.main')}>
      <div
        className={isShellOwned ? undefined : 'relative rounded-[28px] backdrop-blur-[20px]'}
        style={isShellOwned ? undefined : {
          background: 'var(--nh-surface)',
          boxShadow: '0 4px 16px rgba(12,18,38,0.16)',
          border: '1px solid var(--nh-border)',
        }}
      >
        <div
          className="flex h-16 items-center"
        >
          {filteredItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item)}
              onKeyDown={(event) => {
                // Explicit single keyboard activation: Enter/Space run the same
                // handler as pointer click; preventDefault stops the native
                // button activation from firing a second time.
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  handleNav(item)
                }
              }}
              aria-current={item.active ? 'page' : undefined}
              className={cn(
                'flex min-h-11 flex-1 cursor-pointer flex-col items-center justify-center gap-1 bg-transparent transition-all duration-200',
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[var(--nh-primary)]',
                item.active && 'active'
              )}
            >
              {item.main ? (
                <span className="-my-[5px] grid h-8 w-12 place-items-center rounded-full bg-nh-primary text-white">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{item.icon}</svg>
                </span>
              ) : (
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill={getIconFill(item)}
                  className="transition-all duration-200"
                  aria-hidden="true"
                >
                  {item.icon}
                </svg>
              )}
              <span
                className={cn(
                  'font-semibold transition-all duration-200',
                  filteredItems.length > 5 ? 'text-[11px] tracking-tight' : 'text-xs',
                  getLabelColor(item)
                )}
              >
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </nav>
  )
}

// Common nav icons as React elements — matching Flutter's Material Icons
export const NavIcons = {
  orders: <path d="M16.53 11.06 15.47 10l-4.88 4.88-2.12-2.12-1.06 1.06L10.59 17l5.94-5.94zM19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11z" />,
  profile: <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />,
  home: <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />,
  social: <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />,
  activity: <path d="M19.03 2.97c-.38-.38-.9-.59-1.42-.59-.52 0-1.04.21-1.43.59l-8.06 8.06-.31 2.35 2.35-.31 8.06-8.06c.39-.39.59-.91.59-1.43 0-.52-.2-1.04-.59-1.43zM17 7.34L10.94 13.4l-1.05.14.14-1.05L16.34 6.4l.66.94zM3 5v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V9h-2v10H5V5h7V3H5c-1.1 0-2 .9-2 2z" />,
  request: <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />,
  business: <path d="M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z" />,
}
