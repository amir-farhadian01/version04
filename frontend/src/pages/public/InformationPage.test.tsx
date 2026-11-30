import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import InformationPage from './InformationPage'
const get = vi.hoisted(() => vi.fn())
vi.mock('../../lib/api.js', () => ({ default: { get } }))
afterEach(() => { cleanup(); vi.clearAllMocks() })
it('renders CMS content as text without interpreting HTML', async () => {
  get.mockResolvedValue({ data: { data: { title: 'About', content: '<img src=x onerror="alert(1)">', lastEdit: '2026-10-30T00:00:00Z' } } })
  const { container } = render(<MemoryRouter><InformationPage slug="about" /></MemoryRouter>)
  expect(await screen.findByText('<img src=x onerror="alert(1)">')).toBeTruthy()
  expect(container.querySelector('img')).toBeNull()
})
it('does not present an unpublished policy as accepted terms', async () => {
  get.mockRejectedValue({ response: { status: 404 } })
  render(<MemoryRouter><InformationPage slug="terms" /></MemoryRouter>)
  expect(await screen.findByText(/has not been published yet/)).toBeTruthy()
})
