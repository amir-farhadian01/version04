import { useEffect, useRef, type ReactNode } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useLanguage } from '../../i18n'
import { useAuthStore } from '../../store/authStore'
import { signInPath } from '../../lib/authRedirect'
import { PhoneContainer } from '../ui/phone/PhoneContainer'
import { BottomNav, NavIcons, ShellNavOwnershipProvider } from '../ui/phone/BottomNav'
import { AccountAvatarBadge } from '../ui/AccountAvatarBadge'
import { LanguagePicker } from './LanguagePicker'
import { NoticeBell } from './NoticeBell'
import { InboxLink } from './InboxLink'
import { BusinessModeBar } from './BusinessModeBar'
import { businessToOpen, rememberBusiness, useMyWorkspaces } from '../../services/myWorkspaces'

/**
 * AppShell — Persistent shared shell for all main pages.
 *
 * Provides:
 * - PhoneContainer: the whole screen on a phone, a framed column on a wider one
 * - Sticky header with StatusBar + user avatar
 * - Scrollable content area via <Outlet />
 * - THE single persistent bottom navigation bar. Shell nav ownership
 *   is enforced via ShellNavOwnershipProvider (see BottomNav.tsx): the bar
 *   below is marked isShellOwned, while page-rendered BottomNav copies inside
 *   this shell suppress themselves — exactly one bar is visible. The shell
 *   derives the bar's active item from useLocation for its destination route
 *   families (R1).
 * - The bar has its own row under the content, so it never covers a page.
 *
 * Auth pages (Login) and full-screen flows (OrderWizard) are excluded
 * from this shell by using different layouts.
 */
/**
 * Active route aliases per shell nav item id (R2). Verified against the real
 * router families (frontend/src/app/router.tsx): the same destination is
 * served under multiple paths (e.g. HomePage at /, /home, /app/home), which
 * manager runtime QA on port 5180 exposed after R1. Exact aliases match the
 * path itself; prefix aliases match the path and any descendant. Kept
 * explicit and exported so the focused test verifies every alias as a
 * regression table.
 */
export const NAV_ACTIVE_ROUTE_ALIASES: Record<string, { exact: string[]; prefixes: string[] }> = {
  home: { exact: ['/', '/home', '/app/home'], prefixes: [] },
  social: { exact: ['/explore', '/social', '/app/social'], prefixes: ['/explorer'] },
  orders: { exact: [], prefixes: ['/app/orders'] },
  // Notifications open from the profile page
  profile: { exact: ['/app/profile', '/activity', '/app/activity'], prefixes: ['/profile'] },
  biz: { exact: [], prefixes: ['/business'] },
}

function matchesNavRouteFamily(itemId: string, pathname: string): boolean {
  const family = NAV_ACTIVE_ROUTE_ALIASES[itemId]
  if (!family) return false
  return (
    family.exact.includes(pathname) ||
    family.prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  )
}

export function AppShell() {
  const { user, token, refreshUser } = useAuthStore()
  const location = useLocation()
  const { pathname } = location
  const { t, dir, language } = useLanguage()
  const content = useRef<HTMLDivElement>(null)
  // The home page and the form share this box: the form must not open half way down.
  useEffect(() => { if (pathname === '/request' && content.current) content.current.scrollTop = 0 }, [pathname])

  // Active route indication (R2): the shell nav is the only bar inside the
  // shell, so the shell derives each item's active state from the current
  // location via the explicit alias table above (router-verified). Standalone
  // BottomNav usage keeps its explicit active/callback behavior.
  const isHomeActive = matchesNavRouteFamily('home', pathname)
  const isExplorerActive = matchesNavRouteFamily('social', pathname)
  const isOrdersActive = matchesNavRouteFamily('orders', pathname)
  const isProfileActive = matchesNavRouteFamily('profile', pathname)
  const isBusinessActive = matchesNavRouteFamily('biz', pathname)

  // Two modes with two different bars. Business mode is every page under /business/<id>.
  const navigate = useNavigate()
  const businesses = useMyWorkspaces().data ?? []
  const current = user && isBusinessActive ? pathname.split('/')[2] ?? '' : ''
  const opens = businessToOpen(businesses, user?.companyId)
  const isMine = businesses.some(({ id }) => id === current)
  useEffect(() => { if (isMine) rememberBusiness(current) }, [current, isMine])

  const panel = (id: string, label: string, path: string, icon: ReactNode) => {
    const to = `/business/${current}${path}`
    const active = path ? pathname === to || pathname.startsWith(`${to}/`) : pathname === to
    return { id, label, icon, active, onClick: () => navigate(to) }
  }
  const items = current ? [
    panel('today', t('nav.today'), '', NavIcons.home),
    panel('customers', t('biz.customers'), '/clients', NavIcons.social),
    panel('calendar', t('biz.calendar'), '/calendar', NavIcons.orders),
    panel('requests', t('nav.requests'), '/messages', NavIcons.activity),
  ] : [
    { id: 'home', label: t('nav.home'), icon: NavIcons.home, active: isHomeActive },
    { id: 'social', label: t('nav.explore'), icon: NavIcons.social, active: isExplorerActive },
    { id: 'request', label: t('nav.request'), icon: NavIcons.request, main: true, active: pathname === '/request', onClick: () => navigate('/request') },
    { id: 'orders', label: t('nav.orders'), icon: NavIcons.orders, active: isOrdersActive },
    { id: 'profile', label: t('nav.profile'), icon: NavIcons.profile, active: isProfileActive },
    // Only for somebody who works in a business: one tap into it.
    ...(opens ? [{ id: 'to-business', label: t('nav.business'), icon: NavIcons.business, onClick: () => navigate(`/business/${opens.id}`) }] : []),
  ]

  // On mount, refresh user data to ensure avatarUrl and other fields are up to date
  useEffect(() => {
    if (token && user) {
      refreshUser()
    }
    // Only run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="flex min-h-dvh items-center justify-center bg-nh-bg sm:px-4 sm:py-5 font-sans">
      <PhoneContainer>
        <ShellNavOwnershipProvider>
          <div dir={dir} lang={language} className="relative h-full flex flex-col bg-nh-bg">
            {/* ── Header ── */}
            <div className={`sticky top-0 z-50 shrink-0 ${isHomeActive ? 'bg-nh-primary' : 'border-b border-nh-border bg-nh-bg'}`}>
              <div className="flex min-h-[60px] items-center justify-between px-5 py-2">
                <Link to="/" className={`inline-flex min-h-11 items-center text-lg font-extrabold no-underline ${isHomeActive ? 'text-white' : 'text-nh-text'}`}>Neighborly</Link>
                <div className="flex items-center gap-2">
                <LanguagePicker onColor={isHomeActive} />
                {user ? (
                  <>
                    <InboxLink workspaceId={isMine ? current : undefined} onColor={isHomeActive} />
                    <NoticeBell onColor={isHomeActive} />
                    <AccountAvatarBadge user={user} size="sm" />
                  </>
                ) : (
                  <Link to={signInPath(location)} className={`inline-flex min-h-11 items-center rounded-nh-btn px-4 text-sm font-bold text-white no-underline ${isHomeActive ? 'bg-nh-ink' : 'bg-nh-primary'}`}>{t('nav.signIn')}</Link>
                )}
                </div>
              </div>
            </div>

            {current && <BusinessModeBar businesses={businesses} current={current} />}

            {/* ── Content ── */}
            {/* Pages whose words are not in the language files yet stay English, left to right. */}
            <div ref={content} className="flex-1 overflow-auto" {...(isHomeActive || isExplorerActive || isOrdersActive || pathname === '/request' || pathname.startsWith('/biz/') ? {} : { dir: 'ltr', lang: 'en' })}>
              <Outlet />
            </div>

            {/* ── Bottom Nav (single shell-owned instance) ── */}
            <div className="shrink-0 border-t border-nh-border bg-nh-bg pb-[env(safe-area-inset-bottom)]">
              <BottomNav
                isShellOwned
                items={items}
              />
            </div>
          </div>
        </ShellNavOwnershipProvider>
      </PhoneContainer>
    </div>
  )
}