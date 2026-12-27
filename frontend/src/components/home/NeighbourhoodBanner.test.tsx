import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import NeighbourhoodBanner from './NeighbourhoodBanner.js'
const weather = vi.hoisted(() => ({ data: { enabled: true, temp: 12, condition: 'cloudy', humidity: null, windSpeed: null }, isLoading: false }))
vi.mock('../../services/homeContentApi.js', () => ({ useWeather: () => weather, useActiveAlerts: () => ({ data: [], isLoading: false }) }))
afterEach(() => { cleanup(); weather.data.enabled = true })
it('shows current weather without inventing future observations', () => {
  render(<NeighbourhoodBanner neighbourhoodName="Local area" onExpand={() => {}} />)
  expect(screen.getByText('12°')).toBeTruthy()
  expect(screen.queryByText('+1h')).toBeNull()
  expect(screen.queryByText('13°')).toBeNull()
})
it('shows nothing when there is no weather and no alert', () => {
  weather.data.enabled = false
  const { container } = render(<NeighbourhoodBanner neighbourhoodName="Local area" />)
  expect(container.firstChild).toBeNull()
})
it('uses a native disclosure button and preserves heading semantics', () => {
  const onExpand = vi.fn()
  render(<NeighbourhoodBanner neighbourhoodName="Local area" onExpand={onExpand} />)
  const control = screen.getByRole('button', { name: 'Show details: weather and alerts for Local area' })
  fireEvent.click(control)
  expect(control.getAttribute('aria-expanded')).toBe('true')
  expect(onExpand).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('heading', { name: 'Weather & Alerts · Local area' })).toBeTruthy()
  fireEvent.click(control)
  expect(control.getAttribute('aria-expanded')).toBe('false')
})
