// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import PublicPages from './PublicPages'
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }))
vi.mock('../lib/api.js', () => ({ default: api }))
afterEach(() => { cleanup(); vi.clearAllMocks() })
it('preserves draft input after save failure', async () => {
  api.get.mockResolvedValue({ data: [] }); api.post.mockRejectedValue(new Error('offline'))
  render(<PublicPages />)
  const content = await screen.findByLabelText('Content')
  fireEvent.change(content, { target: { value: 'Draft about our service' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save page' }))
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect((content as HTMLTextAreaElement).value).toBe('Draft about our service')
  expect(api.post).toHaveBeenCalledWith('/admin/pages', { title: 'About us', slug: 'about', content: 'Draft about our service', status: 'draft' })
})
it('blocks publishing unresolved legal placeholders', async () => {
  api.get.mockResolvedValue({ data: [] })
  render(<PublicPages />)
  fireEvent.change(await screen.findByLabelText('Page'), { target: { value: 'terms' } })
  fireEvent.change(screen.getByLabelText('Content'), { target: { value: 'Operator: [[LEGAL_OPERATOR]]' } })
  fireEvent.change(screen.getByLabelText('Publication status'), { target: { value: 'published' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save page' }))
  expect(await screen.findByText(/Resolve draft placeholders/)).toBeTruthy()
  expect(api.post).not.toHaveBeenCalled()
})
it('fills the form with the saved page, and with the page that is chosen next', async () => {
  api.get.mockResolvedValue({ data: [
    { id: '1', slug: 'about', title: 'About', content: 'Saved about', status: 'published' },
    { id: '2', slug: 'terms', title: 'Terms', content: 'Saved terms', status: 'draft' },
  ] })
  render(<PublicPages />)
  const content = () => (screen.getByLabelText('Content') as HTMLTextAreaElement).value
  await screen.findByLabelText('Content')
  expect(content()).toBe('Saved about')
  fireEvent.change(screen.getByLabelText('Page'), { target: { value: 'terms' } })
  expect(content()).toBe('Saved terms')
  fireEvent.change(screen.getByLabelText('Page'), { target: { value: 'privacy' } })
  expect(content()).toBe('')
})
