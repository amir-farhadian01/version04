import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { saveDraftLocally } from '../../../services/orderDraft.js'
import api from '../../../lib/api.js'
import OrderWizard from '../OrderWizard'

vi.mock('../../../lib/api.js', () => ({
  default: { get: vi.fn() },
}))

// /order/new without a serviceId used to dead-end on a step with nothing actionable.
// The wizard must redirect to the service discovery surface (/explore) instead, while
// a preselected service (?serviceId=…) keeps the wizard running.

function renderWizard(search: string) {
  return render(
    <MemoryRouter initialEntries={[`/order/new${search}`]}>
      <Routes>
        <Route path="/order/new" element={<OrderWizard />} />
        <Route path="/explore" element={<div>EXPLORE_FALLBACK</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('OrderWizard entry', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === '/service-catalog/svc-1') {
        return { data: { id: 'svc-1', name: 'Test Service', price: 89 } }
      }
      if (url === '/service-catalog/svc-1/schema') {
        return { data: { schema: null, breadcrumbs: [], serviceCatalog: { id: 'svc-1' } } }
      }
      throw new Error(`Unexpected URL: ${url}`)
    })
  })

  afterEach(() => vi.clearAllMocks())

  it('redirects bare /order/new to /explore instead of dead-ending', async () => {
    renderWizard('')
    expect(await screen.findByText('EXPLORE_FALLBACK')).toBeDefined()
  })

  it('resumes the wizard when a service is preselected', async () => {
    renderWizard('?serviceId=svc-1')
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/service-catalog/svc-1')
      expect(screen.queryByText('EXPLORE_FALLBACK')).toBeNull()
    })
    expect((await screen.findAllByText('Test Service')).length).toBeGreaterThan(0)
    expect(screen.getByText('Selected Service')).toBeDefined()
  })

  it('keeps the selected service id and explains a detail failure', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === '/service-catalog/svc-1') {
        throw { response: { status: 502 } }
      }
      return { data: { schema: null, breadcrumbs: [], serviceCatalog: { id: 'svc-1' } } }
    })
    renderWizard('?serviceId=svc-1')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'We could not load this service. Your selection is kept; please try again.',
    )
    expect(screen.getByText('Selected Service')).toBeDefined()
    expect(screen.getByText('—')).toBeDefined()
    expect(screen.queryByText('EXPLORE_FALLBACK')).toBeNull()
  })

  it('keeps the resolved service when the optional schema cannot be loaded', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === '/service-catalog/svc-1') {
        return { data: { id: 'svc-1', name: 'Test Service', price: 89 } }
      }
      if (url === '/service-catalog/svc-1/schema') {
        throw { response: { status: 401 } }
      }
      throw new Error(`Unexpected URL: ${url}`)
    })
    renderWizard('?serviceId=svc-1')
    expect((await screen.findAllByText('Test Service')).length).toBeGreaterThan(0)
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Some optional service questions could not be loaded. You can continue with the available details.',
    )
  })

  it('resumes the wizard from a saved draft that already has a selection', async () => {
    saveDraftLocally({
      step: 2,
      serviceId: 'svc-saved',
      updatedAt: new Date().toISOString(),
    } as Parameters<typeof saveDraftLocally>[0])
    renderWizard('')
    await waitFor(() => {
      expect(screen.queryByText('EXPLORE_FALLBACK')).toBeNull()
    })
  })
})
