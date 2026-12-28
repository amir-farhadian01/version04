import { Outlet, useLocation } from 'react-router-dom'
import { PhoneContainer } from '../ui/phone/PhoneContainer'
import { PageHeader } from './PageHeader'
import { LanguagePicker } from './LanguagePicker'
import { useLanguage, type WordKey } from '../../i18n'
import { PublicInfoLinks } from '../ui/PublicInfoLinks.js'

/**
 * SimpleLayout — Light chrome wrapper for standalone pages.
 *
 * Provides:
 * - PhoneContainer: the whole screen on a phone, a framed column on a wider one
 * - Consistent sticky PageHeader with auto-derived title + back button
 * - Scrollable content area via <Outlet />
 * - Minimal footer with brand mark
 *
 * Used for: information pages, Order flow (OrderWizard, OrderDetail), Order detail.
 * Does NOT include the full BottomNav — that's for AppShell only.
 */

type RouteMeta = { title?: WordKey; showBack: boolean; onBlue?: boolean }

/** Map route prefixes to page titles and back visibility */
const ROUTE_META: Record<string, RouteMeta> = {
  '/about': { title: 'info.about', showBack: true },
  '/contact': { title: 'info.contact', showBack: true },
  '/terms': { title: 'info.terms', showBack: true },
  '/privacy': { title: 'info.privacy', showBack: true },
  '/order/new': { title: 'order.newTitle', showBack: true },
  '/orders/': { title: 'booking.order', showBack: true, onBlue: true },
}

function getRouteMeta(pathname: string): RouteMeta {
  // Check exact prefixes first (longer matches take priority)
  const matches = Object.entries(ROUTE_META)
    .filter(([prefix]) => pathname.startsWith(prefix))
    .sort((a, b) => b[0].length - a[0].length)
  if (matches.length > 0) {
    return matches[0][1]
  }
  return { showBack: false }
}

export function SimpleLayout() {
  const location = useLocation()
  const { t, dir, language } = useLanguage()
  const { title, showBack, onBlue } = getRouteMeta(location.pathname)

  return (
    <div className="flex min-h-dvh items-center justify-center bg-nh-bg sm:px-4 sm:py-5 font-sans">
      <PhoneContainer>
        <div dir={dir} lang={language} className="relative h-full flex flex-col bg-nh-bg">
          {/* ── Header ── */}
          <PageHeader title={title && t(title)} showBack={showBack} onBlue={onBlue} rightAction={<LanguagePicker onColor={onBlue} />} />

          {/* ── Content ── */}
          <div className="flex-1 overflow-auto">
            <Outlet />
          </div>

          {/* ── Footer ── */}
          <div className="shrink-0 border-t border-nh-border bg-nh-bg/90 backdrop-blur-lg">
            <PublicInfoLinks />
          </div>
        </div>
      </PhoneContainer>
    </div>
  )
}
