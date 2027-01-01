import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import DetailsStep from '../steps/DetailsStep.js'

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('../../../lib/api.js', () => ({ default: { get, post } }))

it('does not go on while the questions of the service cannot be loaded', async () => {
  get.mockRejectedValueOnce({ response: { status: 500 } })
  get.mockResolvedValue({ data: { schema: { fields: [{ id: 'q', label: 'How big?', type: 'text', required: false }] } } })
  render(<DetailsStep draft={{ serviceCatalogId: 's', step: 2, updatedAt: '' }} onUpdate={vi.fn()} onNext={vi.fn()} onBack={vi.fn()} />)

  expect(await screen.findByRole('alert')).toHaveTextContent('did not load')
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByLabelText('How big?')).toBeInTheDocument()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled())
})
