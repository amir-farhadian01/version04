import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AsyncState } from './AsyncState'
import ActiveOffersTab from '../../pages/business/tabs/ActiveOffersTab'

function renderState(overrides: Partial<React.ComponentProps<typeof AsyncState>> = {}) {
  return render(<AsyncState loading={false} hasData={false} isEmpty={false} loadingLabel="Loading records…" emptyTitle="No records" emptyDescription="New records will appear here." {...overrides}><div>Current records</div></AsyncState>)
}

describe('AsyncState', () => {
  it('announces initial loading', () => {
    renderState({ loading: true })
    expect(screen.getByRole('status')).toHaveTextContent('Loading records…')
  })

  it('renders an actionable error and disables retry while pending', () => {
    const retry = vi.fn()
    renderState({ error: 'Could not load records.', onRetry: retry, retrying: true })
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load records.')
    expect(screen.getByRole('button', { name: 'Retrying…' })).toBeDisabled()
  })

  it('renders an explanatory empty state and success children', () => {
    const { rerender } = renderState({ isEmpty: true })
    expect(screen.getByText('No records')).toBeInTheDocument()
    expect(screen.getByText('New records will appear here.')).toBeInTheDocument()
    rerender(<AsyncState loading={false} hasData isEmpty={false} loadingLabel="Loading records…" emptyTitle="No records" emptyDescription="New records will appear here."><div>Current records</div></AsyncState>)
    expect(screen.getByText('Current records')).toBeInTheDocument()
  })

  it('preserves current data while refreshing or reporting a refresh failure', () => {
    const retry = vi.fn()
    const { rerender } = renderState({ loading: true, hasData: true })
    expect(screen.getByRole('status')).toHaveTextContent('Refreshing…')
    expect(screen.getByText('Current records')).toBeInTheDocument()
    rerender(<AsyncState loading={false} hasData isEmpty={false} error="Refresh failed." loadingLabel="Loading records…" emptyTitle="No records" emptyDescription="New records will appear here." onRetry={retry}><div>Current records</div></AsyncState>)
    expect(screen.getByRole('alert')).toHaveTextContent('Refresh failed.')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(retry).toHaveBeenCalledOnce()
    expect(screen.getByText('Current records')).toBeInTheDocument()
  })
})

describe('ActiveOffersTab', () => {
  it('uses the shared named loading and retry states', () => {
    const refresh = vi.fn()
    const { rerender } = render(<ActiveOffersTab offers={[]} loading error={null} onRefresh={refresh} />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading active offers…')
    rerender(<ActiveOffersTab offers={[]} loading={false} error="Orders are unavailable." onRefresh={refresh} />)
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(refresh).toHaveBeenCalledOnce()
  })
})
