import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BusinessDashboard from '../BusinessDashboard.js'

const get = vi.hoisted(() => vi.fn())
const logout = vi.hoisted(() => vi.fn())
vi.mock('../../../lib/api', () => ({ default: { get } }))
vi.mock('../../../store/authStore', () => ({ useAuthStore: () => ({ logout }) }))

const overview = {
  activeOrders: 1,
  pendingQuotes: 0,
  todayAppointments: 0,
  revenueThisMonth: 0,
  upcomingAppointments: [],
  recentOrders: [],
  staff: [],
  pipeline: [],
  topCustomers: [{ userId: 'customer-1', displayName: 'Dana Customer', totalSpent: 4200, orderCount: 3 }],
  recentActivity: [],
}

beforeEach(() => {
  get.mockReset()
  logout.mockReset()
  get.mockResolvedValue({ data: overview })
})

function open() {
  render(<MemoryRouter initialEntries={['/business/business-1']}>
    <Routes>
      <Route path="/business/:workspaceId" element={<BusinessDashboard />} />
      <Route path="/business/:workspaceId/*" element={<div>Sub page</div>} />
      <Route path="/auth/login" element={<div>Sign in</div>} />
    </Routes>
  </MemoryRouter>)
}

describe('BIZ-MENU-OPERABILITY-001', () => {
  it('exposes all 10 sidebar entries as semantic controls with correct destinations and honest states', () => {
    open()

    // 8 working destinations + My Business (current page) are real links.
    const links: Array<[RegExp, string]> = [
      [/My Business/, '/business/business-1'],
      [/Users & Roles/, '/business/business-1/staff'],
      [/Services/, '/business/business-1/services'],
      [/Packages/, '/business/business-1/packages'],
      [/Inventory/, '/business/business-1/inventory'],
      [/Calendar & Appointments/, '/business/business-1/calendar'],
      [/My Clients/, '/business/business-1/clients'],
      [/Offers, Orders & Jobs/, '/business/business-1/messages'],
      [/Finance/, '/business/business-1/finance'],
    ]
    for (const [name, href] of links) {
      const matches = screen.getAllByRole('link', { name })
      expect(matches.length).toBeGreaterThanOrEqual(1)
      matches.forEach((link) => expect(link).toHaveAttribute('href', href))
    }
    expect(screen.getByRole('link', { name: /My Business/ })).toHaveAttribute('aria-current', 'page')

    const pending = screen.getByRole('button', { name: /Payment Settings/ })
    expect(pending).toHaveAttribute('type', 'button')
    expect(pending).toHaveAttribute('aria-disabled', 'true')
    expect(pending).toHaveTextContent('Coming soon')
  })

  it('explains a pending entry when activated instead of silently doing nothing', () => {
    open()
    expect(get).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /Payment Settings/ }))
    screen.getAllByRole('status').forEach((status) => {
      expect(status).toHaveTextContent('Payment Settings is not available yet')
    })
    // No navigation, no invented API call.
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('keeps dashboard shortcuts and section links as real links to verified destinations', async () => {
    open()
    // Shortcuts render inside the loaded dashboard view, so wait for data first.
    expect(await screen.findByRole('link', { name: /Staff/ })).toHaveAttribute('href', '/business/business-1/staff')
    expect(screen.getAllByRole('link', { name: 'See all upcoming appointments' }).every((l) => l.getAttribute('href') === '/business/business-1/calendar')).toBe(true)
    expect(screen.getByRole('link', { name: 'Manage staff' })).toHaveAttribute('href', '/business/business-1/staff')
    expect(screen.getByRole('link', { name: /Dana Customer/ })).toHaveAttribute('href', '/business/business-1/clients/customer-1')
  })

  it('opens the mobile drawer, closes it on Escape, and returns focus to the toggle', () => {
    open()
    const toggle = screen.getByRole('button', { name: 'Open business menu' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('dialog', { name: 'Business menu' })).not.toBeInTheDocument()

    fireEvent.click(toggle)
    const dialog = screen.getByRole('dialog', { name: 'Business menu' })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    // The drawer carries the same 10 entries; My Clients is a real link inside it.
    expect(within(dialog).getAllByRole('link', { name: /My Clients/ }).length).toBeGreaterThanOrEqual(1)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Business menu' })).not.toBeInTheDocument()
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(document.activeElement).toBe(toggle)
  })

  it('moves focus into the drawer on open and keeps Tab and Shift+Tab cycling inside it', () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Open business menu' }))
    const dialog = screen.getByRole('dialog', { name: 'Business menu' })

    // Opening the drawer moves focus to its first entry.
    const first = within(dialog).getAllByRole('link', { name: /My Business/ })[0]
    expect(document.activeElement).toBe(first)

    // Shift+Tab from the first entry wraps to the last focusable entry.
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    const items = Array.from(dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'))
    expect(items.length).toBeGreaterThanOrEqual(10)
    expect(document.activeElement).toBe(items[items.length - 1])

    // Tab from the last entry wraps back to the first.
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(first)
  })

  it('restores focus to the toggle when the drawer is closed via the backdrop', () => {
    open()
    const toggle = screen.getByRole('button', { name: 'Open business menu' })
    fireEvent.click(toggle)
    expect(screen.getByRole('dialog', { name: 'Business menu' })).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('biz-menu-backdrop'))
    expect(screen.queryByRole('dialog', { name: 'Business menu' })).not.toBeInTheDocument()
    expect(document.activeElement).toBe(toggle)
  })

  it('closes the drawer and navigates when a drawer destination is activated', () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Open business menu' }))
    const dialog = screen.getByRole('dialog', { name: 'Business menu' })
    fireEvent.click(within(dialog).getByRole('link', { name: /Finance/ }))
    expect(screen.getByText('Sub page')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Business menu' })).not.toBeInTheDocument()
  })

  it('signs out from the drawer using the established logout contract', () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Open business menu' }))
    const dialog = screen.getByRole('dialog', { name: 'Business menu' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Logout' }))
    expect(logout).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Sign in')).toBeInTheDocument()
  })
})
