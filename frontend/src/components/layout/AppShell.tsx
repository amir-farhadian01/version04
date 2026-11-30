import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { PhoneContainer } from '../ui/phone/PhoneContainer'
import { BottomNav, NavIcons, ShellNavOwnershipProvider } from '../ui/phone/BottomNav'
import { AccountAvatarBadge } from '../ui/AccountAvatarBadge'

/**
 * AppShell — Persistent shared shell for all main pages.
 *
 * Provides:
 * - PhoneContainer framing (375×812)
 * - Sticky header with StatusBar + user avatar
 * - Scrollable content area via <Outlet />
 * - THE single persistent floating bottom navigation bar. Shell nav ownership
 *   is enforced via ShellNavOwnershipProvider (see BottomNav.tsx): the bar
 *   below is marked isShellOwned, while page-rendered BottomNav copies inside
 *   this shell suppress themselves — exactly one bar is visible. The shell
 *   derives the bar's active item from useLocation for its destination route
 *   families (R1).
 * - 104px scroll-end reservation for the floating bar (same measured inset as
 *   the onboarding wizard) so page footer actions stay pointer-reachable. The
 *   reservation is a spacer sibling after <Outlet /> — not container padding —
 *   so height:100% page roots keep their calibrated size.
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
  activity: { exact: ['/activity', '/app/activity'], prefixes: [] },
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
  const { pathname } = useLocation()

  // Active route indication (R2): the shell nav is the only bar inside the
  // shell, so the shell derives each item's active state from the current
  // location via the explicit alias table above (router-verified). Standalone
  // BottomNav usage keeps its explicit active/callback behavior.
  const isHomeActive = matchesNavRouteFamily('home', pathname)
  const isExplorerActive = matchesNavRouteFamily('social', pathname)
  const isActivityActive = matchesNavRouteFamily('activity', pathname)
  const isBusinessActive = matchesNavRouteFamily('biz', pathname)

  // On mount, refresh user data to ensure avatarUrl and other fields are up to date
  useEffect(() => {
    if (token && user) {
      refreshUser()
    }
    // Only run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="flex min-h-screen items-center justify-center bg-nh-bg px-4 py-5 pb-10 font-sans">
      <PhoneContainer>
        <ShellNavOwnershipProvider>
          <div className="relative h-full flex flex-col bg-nh-bg">
            {/* ── Header ── */}
            <div className="sticky top-0 z-50 bg-nh-bg/90 backdrop-blur-lg border-b border-nh-border shrink-0">
              <div className="flex items-center justify-end px-4 py-2">
                {user && (
                  <AccountAvatarBadge user={user} size="sm" />
                )}
              </div>
            </div>

            {/* ── Content ── */}
            <div className="flex-1 overflow-auto">
              <Outlet />
              {/* Scroll-end reservation for the floating nav overlay (measured
                  104px inset — see OnboardingWizard calibration) so page footer
                  actions stay pointer-reachable. Spacer sibling, not container
                  padding, so height:100% page roots keep their size. */}
              <div aria-hidden="true" className="h-[104px]" />
            </div>

            {/* ── Bottom Nav (single shell-owned instance) ── */}
            <div className="absolute left-0 right-0 bottom-6 z-50 px-10">
              <BottomNav
                isShellOwned
                items={[
                  { id: 'home', label: 'Home', icon: NavIcons.home, active: isHomeActive },
                  { id: 'social', label: 'Explorer', icon: NavIcons.social, active: isExplorerActive },
                  { id: 'activity', label: 'Activity', icon: NavIcons.activity, active: isActivityActive },
                  { id: 'biz', label: 'Business', isBiz: true, icon: NavIcons.business, active: isBusinessActive },
                ]}
              />
            </div>
          </div>
        </ShellNavOwnershipProvider>
      </PhoneContainer>
    </div>
  )
}