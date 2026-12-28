import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { speak } from '../../i18n'
import api from '../../lib/api'
import { useUiStore } from '../../store/uiStore.js'
import MyPostsPage from './MyPostsPage'

vi.mock('../../lib/api', () => ({ default: { get: vi.fn(), delete: vi.fn() } }))

const post = { id: 'p1', caption: 'My garden', media: [], likeCount: 2, commentCount: 1, createdAt: '2026-11-04T17:00:00.000Z' }

afterEach(() => useUiStore.setState({ language: 'en' }))

it('writes English dates on this English page, and deletes only after a second yes', async () => {
  useUiStore.setState({ language: 'fa' })
  vi.mocked(api.get).mockResolvedValue({ data: { data: [post] } })
  vi.mocked(api.delete).mockResolvedValue({ data: {} })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><MyPostsPage /></MemoryRouter>
    </QueryClientProvider>,
  )
  expect(await screen.findByText(speak('en').fullDate(new Date(post.createdAt)))).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
  fireEvent.click(screen.getByRole('button', { name: 'No, keep it' }))
  expect(api.delete).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(api.delete).toHaveBeenCalledTimes(1))
})
