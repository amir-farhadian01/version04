// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

const post = vi.hoisted(() => vi.fn())
vi.mock('../../lib/api.js', () => ({ default: { post } }))
import VerifyEmail from './VerifyEmail'

const open = (search: string) => render(<MemoryRouter initialEntries={[`/verify-email${search}`]}><VerifyEmail /></MemoryRouter>)
afterEach(() => { cleanup(); post.mockReset() })

it('confirms only when the person presses the button', async () => {
  post.mockRejectedValueOnce({ response: { status: 400, data: { error: 'Invalid or expired token' } } }).mockResolvedValue({ data: {} })
  open('?token=synthetic')
  expect(post).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm my email' }))
  expect(await screen.findByText(/not valid any more/)).toBeTruthy()
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm my email' }))
  expect(await screen.findByText('Email confirmed')).toBeTruthy()
  expect(post).toHaveBeenLastCalledWith('/kyc/v2/level1/verify-email/confirm', { token: 'synthetic' })
})

it('offers a new link when the code is missing', () => {
  open('')
  expect(screen.getByRole('link', { name: 'Send a new link' }).getAttribute('href')).toBe('/profile/kyc')
  expect(screen.queryByRole('button')).toBeNull()
})
