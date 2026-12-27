import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppShell, NAV_ACTIVE_ROUTE_ALIASES } from '../AppShell'
import { BottomNav, NavIcons } from '../../ui/phone/BottomNav'
import { useAuthStore } from '../../../store/authStore'

/**
 * Focused SHELL-NAV-001 regression: one keyboard-operable shared bottom nav.
 *
 * - AppShell-owned nav renders; page-rendered BottomNav copies inside the
 *   shell are suppressed (exactly one visible bar).
 * - Standalone BottomNav outside the shell still renders.
 * - Nav items are semantic type=button inside a labeled <nav>, with visible
 *   focus styles; Enter/Space activate the actual existing destinations.
 * - Business visibility rules unchanged (existing role fixtures only — no
 *   new grants invented).
 */

const legacyNavClick = vi.fn()

function LegacyPage() {
  return (
    <div>
      <button type="button">Legacy footer action</button>
      {/* Page-owned duplicate nav as legacy pages render it */}
      <BottomNav
        items={[
          { id: 'home', label: 'Legacy Home', icon: NavIcons.home, onClick: legacyNavClick },
        ]}
      />
    </div>
  )
}

function renderShellAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/legacy" element={<LegacyPage />} />
          <Route path="/" element={<div data-testid="home-probe">Home Probe</div>} />
          <Route path="/explorer" element={<div data-testid="explorer-probe">Explorer Probe</div>} />
          <Route path="/app/activity" element={<div data-testid="activity-probe">Activity Probe</div>} />
          <Route path="/business/:companyId" element={<div data-testid="biz-probe">Biz Probe</div>} />
          {/* Catch-all probe: alias routes render the shell even without a
              specific child route, matching how real alias paths mount it. */}
          <Route path="*" element={<div data-testid="alias-probe">Alias Probe</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  )
}

function renderShellAtLegacy() {
  return renderShellAt('/legacy')
}

describe('AppShell shared bottom navigation ownership (SHELL-NAV-001)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ user: null, token: null })
  })

  it('renders exactly one navigation region when a legacy page renders its own BottomNav inside the shell', () => {
    renderShellAtLegacy()

    const navs = screen.getAllByRole('navigation', { name: /main/i })
    expect(navs).toHaveLength(1)

    // Shell-owned items are the visible ones.
    expect(screen.getByRole('button', { name: 'Home' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Explore' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Orders' })).toBeInTheDocument()

    // No false active state: the legacy placeholder route is not a nav destination.
    expect(screen.getByRole('button', { name: 'Home' })).not.toHaveAttribute('aria-current')

    // Page-owned duplicate is suppressed (rendered null), callback untouched.
    expect(screen.queryByRole('button', { name: 'Legacy Home' })).not.toBeInTheDocument()
    expect(screen.queryByText('Legacy Home')).not.toBeInTheDocument()
    expect(legacyNavClick).not.toHaveBeenCalled()

    // Page footer content still renders alongside the single bar.
    expect(screen.getByRole('button', { name: 'Legacy footer action' })).toBeInTheDocument()
  })

  it('gives the bar its own row, so it never covers the page', () => {
    const { container } = renderShellAtLegacy()

    const content = container.querySelector('.flex-1.overflow-auto')
    const bar = screen.getByRole('navigation', { name: /main/i }).parentElement
    expect(content?.nextElementSibling).toBe(bar)
    expect(bar).toHaveClass('shrink-0')
    expect(bar).not.toHaveClass('absolute')
  })

  it('still renders BottomNav normally outside the shell (standalone usage)', () => {
    render(
      <MemoryRouter>
        <BottomNav
          items={[{ id: 'home', label: 'Standalone Home', icon: NavIcons.home }]}
        />
      </MemoryRouter>
    )

    expect(screen.getByRole('navigation', { name: /main/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Standalone Home' })).toBeInTheDocument()
  })

  it('renders semantic type=button items inside a labeled nav with visible focus styles', () => {
    renderShellAtLegacy()

    const homeButton = screen.getByRole('button', { name: 'Home' })
    expect(homeButton.tagName).toBe('BUTTON')
    expect(homeButton).toHaveAttribute('type', 'button')

    const nav = homeButton.closest('nav')
    expect(nav).not.toBeNull()
    expect(nav).toHaveAttribute('aria-label', 'Main')

    homeButton.focus()
    expect(homeButton).toHaveFocus()
    expect(homeButton.className).toContain('focus-visible:outline')
  })

  it('brings a guest back to the same page after signing in', () => {
    useAuthStore.setState({ user: null, token: null })
    renderShellAt('/biz/b1?tab=services')
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/auth/login?next=%2Fbiz%2Fb1%3Ftab%3Dservices')
  })

  it('activates the existing Home destination with keyboard Enter', () => {
    renderShellAtLegacy()

    const homeButton = screen.getByRole('button', { name: 'Home' })
    homeButton.focus()
    fireEvent.keyDown(homeButton, { key: 'Enter' })

    expect(screen.getByTestId('home-probe')).toBeInTheDocument()

    // Active indication follows the navigation to the home route.
    expect(screen.getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
  })

  it('activates the existing Explore destination with keyboard Space', () => {
    renderShellAtLegacy()

    const explorerButton = screen.getByRole('button', { name: 'Explore' })
    explorerButton.focus()
    fireEvent.keyDown(explorerButton, { key: ' ' })

    expect(screen.getByTestId('explorer-probe')).toBeInTheDocument()
  })

  it('keeps business item hidden for customer fixture (visibility rules unchanged)', () => {
    useAuthStore.setState({ user: { id: 'user-customer', firstName: 'Cus', lastName: 'Tomer', email: 'c@example.com', roles: ['CUSTOMER'] } })

    renderShellAtLegacy()

    expect(screen.queryByRole('button', { name: 'Business' })).not.toBeInTheDocument()
  })

  it('shows business item for provider fixture and keyboard Enter reaches the dashboard', () => {
    useAuthStore.setState({ user: { id: 'user-provider', firstName: 'Pro', lastName: 'Vider', email: 'p@example.com', roles: ['provider'], companyId: 'company-1' } })

    renderShellAtLegacy()

    const bizButton = screen.getByRole('button', { name: 'Business' })
    bizButton.focus()
    fireEvent.keyDown(bizButton, { key: 'Enter' })

    expect(screen.getByTestId('biz-probe')).toBeInTheDocument()
  })

  it('marks Home active on the home route only (active appearance preserved)', () => {
    renderShellAt('/')

    const homeButton = screen.getByRole('button', { name: 'Home' })
    expect(homeButton).toHaveAttribute('aria-current', 'page')
    expect(homeButton.querySelector('svg')).toHaveAttribute('fill', 'var(--nh-primary)')
    expect(screen.getByRole('button', { name: 'Explore' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('button', { name: 'Orders' })).not.toHaveAttribute('aria-current')
    expect(screen.queryByRole('button', { name: 'Business' })).not.toBeInTheDocument()
  })

  it('marks Explore active on the explorer route', () => {
    renderShellAt('/explorer')

    expect(screen.getByRole('button', { name: 'Explore' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Home' })).not.toHaveAttribute('aria-current')
    expect(screen.getByTestId('explorer-probe')).toBeInTheDocument()
  })

  it('marks Profile active on the activity route, which opens from it', () => {
    renderShellAt('/app/activity')

    expect(screen.getByRole('button', { name: 'Profile' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Home' })).not.toHaveAttribute('aria-current')
    expect(screen.getByTestId('activity-probe')).toBeInTheDocument()
  })

  it('marks Business active on the business route family for a provider user', () => {
    useAuthStore.setState({ user: { id: 'user-provider', firstName: 'Pro', lastName: 'Vider', email: 'p@example.com', roles: ['provider'], companyId: 'company-1' } })

    renderShellAt('/business/company-1')

    const bizButton = screen.getByRole('button', { name: 'Business' })
    expect(bizButton).toHaveAttribute('aria-current', 'page')
    expect(bizButton.querySelector('svg')).toHaveAttribute('fill', 'var(--nh-primary)')
    expect(screen.getByRole('button', { name: 'Home' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('button', { name: 'Explore' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('button', { name: 'Orders' })).not.toHaveAttribute('aria-current')
  })

  it('activates the correct nav item for every router alias in the active-route table (R2)', () => {
    // Business item requires a business role to render for its aliases;
    // existing provider fixture only (no new grants).
    useAuthStore.setState({ user: { id: 'user-provider', firstName: 'Pro', lastName: 'Vider', email: 'p@example.com', roles: ['provider'], companyId: 'company-1' } })

    const navButtonNames: Record<string, string> = {
      home: 'Home',
      social: 'Explore',
      orders: 'Orders',
      profile: 'Profile',
      biz: 'Business',
    }

    const cases = Object.entries(NAV_ACTIVE_ROUTE_ALIASES).flatMap(([id, family]) => [
      ...family.exact.map((alias) => ({ alias, id })),
      ...family.prefixes.flatMap((prefix) => [
        { alias: prefix, id },
        { alias: `${prefix}/general`, id },
      ]),
    ])

    // 3 home + 3 social + 2 explorer forms + 2 orders forms + 3 profile + 2 profile forms + 2 biz forms
    expect(cases).toHaveLength(17)

    for (const { alias, id } of cases) {
      const { unmount } = renderShellAt(alias)

      for (const [itemId, name] of Object.entries(navButtonNames)) {
        const button = screen.getByRole('button', { name })
        if (itemId === id) {
          expect(button, `${alias}: ${name} should be active`).toHaveAttribute('aria-current', 'page')
        } else {
          expect(button, `${alias}: ${name} should not be active`).not.toHaveAttribute('aria-current')
        }
      }

      unmount()
    }
  })
})