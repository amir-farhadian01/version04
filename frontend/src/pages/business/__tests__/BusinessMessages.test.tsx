import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import BusinessMessages from '../BusinessMessages.js'

const get = vi.hoisted(() => vi.fn())

vi.mock('../../../lib/api', () => ({ default: { get } }))
vi.mock('../../../components/ui/phone/StatusBar', () => ({ StatusBar: () => null }))
vi.mock('../../../components/ui/phone/BottomNav', () => ({
  BottomNav: () => null,
  NavIcons: { home: null, social: null, activity: null, business: null },
}))

const emptyOrdersFixture = { items: [], total: 0, page: 1, pageSize: 50 }

function openMessages() {
  return render(
    <MemoryRouter initialEntries={['/business/business-1/messages']}>
      <Routes>
        <Route path="/business/:workspaceId/messages" element={<BusinessMessages />} />
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(() => vi.clearAllMocks())

describe('BusinessMessages isolated fixtures', () => {
  it('renders the loading state before the isolated empty fixture resolves', async () => {
    let resolveOrders: ((value: { data: typeof emptyOrdersFixture }) => void) | undefined
    get.mockImplementationOnce(() => new Promise((resolve) => { resolveOrders = resolve }))

    openMessages()

    expect(screen.getByText('Loading active offers...')).toBeInTheDocument()
    resolveOrders?.({ data: emptyOrdersFixture })
    expect(await screen.findByText('No active offers')).toBeInTheDocument()
  })

  it('renders the isolated empty fixture', async () => {
    get.mockResolvedValueOnce({ data: emptyOrdersFixture })

    openMessages()

    expect(await screen.findByText('No active offers')).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith('/orders/provider/me', {
      params: { phases: 'negotiation,matching,contracted,in_progress', page: 1, pageSize: 50 },
    })
  })

  it('retries an isolated API error without changing the orders contract', async () => {
    get
      .mockRejectedValueOnce({ response: { data: { error: 'Offers are temporarily unavailable' } } })
      .mockResolvedValueOnce({ data: emptyOrdersFixture })

    openMessages()

    expect(await screen.findByRole('alert')).toHaveTextContent('Offers are temporarily unavailable')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('No active offers')).toBeInTheDocument()
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2))
  })
})
