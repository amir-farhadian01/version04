import '@testing-library/jest-dom'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import OnboardingWizard from '../OnboardingWizard.js'

/**
 * Focused regressions for ONBOARD-CATALOG-001 (wizard package step).
 *
 * - The package step must load the REAL service catalog from GET
 *   /service-catalog ({ items } envelope) — never the legacy GET /services
 *   list: Service.id ≠ ServiceCatalog.id.
 * - The created legacy Service.id must NOT preselect the catalog select.
 * - The POST /workspaces/:id/service-packages payload must carry the catalog
 *   id AND an explicit bookingMode ('inherit_from_catalog') — previously
 *   missing, which the backend rejects with 400.
 * - Loading/error/empty catalog states are honest and block submission.
 * - A failing package POST keeps the entered data on the step.
 */

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }))
vi.mock('../../../lib/api', () => ({ default: api }))

const CATALOG_ITEMS = [
  { id: 'cat-1', name: 'Hair styling', category: 'Beauty', slug: 'hair-styling', categoryId: 'c-1', lockedBookingMode: 'booking' },
  { id: 'cat-2', name: 'Barbering', category: null, slug: 'barbering', categoryId: 'c-2', lockedBookingMode: null },
]

function catalogOk() {
  return Promise.resolve({ data: { items: CATALOG_ITEMS } })
}

function mockGet(catalog: () => Promise<unknown>) {
  api.get.mockImplementation((url: string) => {
    if (url.includes('/panel/details')) return Promise.resolve({ data: { data: { hours: [] } } })
    if (url.includes('stripe-status')) return Promise.resolve({ data: { data: { connected: false } } })
    if (url === '/service-catalog') return catalog()
    return Promise.reject(new Error(`Unexpected GET ${url}`))
  })
}

function wizardEl(workspaceId: string) {
  return (
    <MemoryRouter initialEntries={[`/business/${workspaceId}/onboarding`]}>
      <Routes>
        <Route path="/business/:workspaceId/onboarding" element={<OnboardingWizard />} />
        <Route path="/business/:workspaceId" element={<div>Workspace Home</div>} />
      </Routes>
    </MemoryRouter>
  )
}

/** Hours -> Service -> Package step, with per-test catalog GET behavior. */
async function walkToPackage(catalog: () => Promise<unknown>) {
  mockGet(catalog)
  api.put.mockResolvedValue({ data: {} })
  api.post.mockImplementation((url: string) => {
    if (url === '/services') return Promise.resolve({ data: { id: 'svc-legacy-9' } })
    if (String(url).includes('/service-packages')) return Promise.resolve({ data: {} })
    return Promise.reject(new Error(`Unexpected POST ${url}`))
  })
  render(wizardEl('ws-1'))
  fireEvent.click(await screen.findByText('Next: Create Service →'))
  await screen.findByPlaceholderText('Price (CAD in cents, e.g. 5000 for $50)')
  const textboxes = screen.getAllByRole('textbox')
  for (const el of textboxes) {
    fireEvent.change(el, { target: { value: el.tagName === 'TEXTAREA' ? '' : 'Haircut' } })
  }
  fireEvent.change(screen.getByPlaceholderText('Price (CAD in cents, e.g. 5000 for $50)'), {
    target: { value: '5000' },
  })
  fireEvent.click(screen.getByText('Next: Create Package →'))
  await screen.findByText('Create Your First Package')
}

function fillPackageForm() {
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'cat-1' } })
  fireEvent.change(screen.getByPlaceholderText('Package name *'), { target: { value: 'Cut & Style' } })
  fireEvent.change(screen.getByPlaceholderText('Price (cents) *'), { target: { value: '3000' } })
  fireEvent.change(screen.getByPlaceholderText('Duration (min) *'), { target: { value: '60' } })
}

describe('OnboardingWizard package step — real service catalog (ONBOARD-CATALOG-001)', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('loads catalog options from GET /service-catalog and posts the catalog id with explicit inherit_from_catalog bookingMode', async () => {
    await walkToPackage(catalogOk)
    await screen.findByRole('option', { name: 'Hair styling' })

    const combo = screen.getByRole('combobox')
    const optionValues = Array.from(combo.querySelectorAll('option')).map((o) => o.value)
    // Only real catalog rows are offered — never legacy Service ids.
    expect(optionValues).toEqual(['', 'cat-1', 'cat-2'])
    expect(optionValues).not.toContain('svc-legacy-9')

    fillPackageForm()
    fireEvent.click(screen.getByText('Next: Invite Staff →'))

    await screen.findByText('Invite Staff Members')
    const packagePost = api.post.mock.calls.find(([url]) => String(url).includes('/service-packages'))
    expect(packagePost).toBeDefined()
    const [url, body] = packagePost!
    expect(url).toBe('/workspaces/ws-1/service-packages')
    expect(body).toMatchObject({
      name: 'Cut & Style',
      serviceCatalogId: 'cat-1',
      bookingMode: 'inherit_from_catalog',
      finalPrice: 3000,
      durationMinutes: 60,
    })
  })

  it('does not preselect the created legacy Service.id as the catalog', async () => {
    await walkToPackage(catalogOk)
    await screen.findByRole('option', { name: 'Hair styling' })

    expect(screen.getByRole('combobox')).toHaveValue('')

    fireEvent.change(screen.getByPlaceholderText('Package name *'), { target: { value: 'Cut & Style' } })
    fireEvent.change(screen.getByPlaceholderText('Price (cents) *'), { target: { value: '3000' } })
    fireEvent.click(screen.getByText('Next: Invite Staff →'))

    await waitFor(() => expect(screen.getByText('Please select a service')).toBeInTheDocument())
    expect(api.post.mock.calls.some(([url]) => String(url).includes('/service-packages'))).toBe(false)
  })

  it('shows an honest empty state and blocks submission when the catalog is empty', async () => {
    await walkToPackage(() => Promise.resolve({ data: { items: [] } }))

    expect(await screen.findByText(/No service catalogs are available yet/i)).toBeInTheDocument()
    expect(screen.getByRole('combobox')).toBeDisabled()

    fireEvent.change(screen.getByPlaceholderText('Package name *'), { target: { value: 'Cut & Style' } })
    fireEvent.change(screen.getByPlaceholderText('Price (cents) *'), { target: { value: '3000' } })
    fireEvent.click(screen.getByText('Next: Invite Staff →'))

    await waitFor(() => expect(screen.getByText('Please select a service')).toBeInTheDocument())
    expect(api.post.mock.calls.some(([url]) => String(url).includes('/service-packages'))).toBe(false)
  })

  it('shows an honest error state and blocks submission when the catalog read fails', async () => {
    await walkToPackage(() => Promise.reject(new Error('catalog down')))

    expect(await screen.findByText('Could not load the service catalog')).toBeInTheDocument()
    expect(screen.getByRole('combobox')).toBeDisabled()

    fireEvent.change(screen.getByPlaceholderText('Package name *'), { target: { value: 'Cut & Style' } })
    fireEvent.change(screen.getByPlaceholderText('Price (cents) *'), { target: { value: '3000' } })
    fireEvent.click(screen.getByText('Next: Invite Staff →'))

    await waitFor(() =>
      expect(screen.getByText('Service catalog could not be loaded — go back and retry')).toBeInTheDocument(),
    )
    expect(api.post.mock.calls.some(([url]) => String(url).includes('/service-packages'))).toBe(false)
    // Entered data is preserved on the blocked step.
    expect(screen.getByPlaceholderText('Package name *')).toHaveValue('Cut & Style')
  })

  it('keeps the entered package data on the step when the package POST fails', async () => {
    await walkToPackage(catalogOk)
    await screen.findByRole('option', { name: 'Hair styling' })
    api.post.mockImplementation((url: string) => {
      if (url === '/services') return Promise.resolve({ data: { id: 'svc-legacy-9' } })
      if (String(url).includes('/service-packages')) {
        return Promise.reject({ response: { data: { error: 'valid bookingMode is required' } } })
      }
      return Promise.reject(new Error(`Unexpected POST ${url}`))
    })

    fillPackageForm()
    fireEvent.click(screen.getByText('Next: Invite Staff →'))

    await waitFor(() => expect(screen.getByText('valid bookingMode is required')).toBeInTheDocument())
    // Still on the package step with data intact — no silent reset.
    expect(screen.getByText('Create Your First Package')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Package name *')).toHaveValue('Cut & Style')
    expect(screen.getByPlaceholderText('Price (cents) *')).toHaveValue(3000)
    expect(screen.queryByText('Invite Staff Members')).not.toBeInTheDocument()
  })
})
