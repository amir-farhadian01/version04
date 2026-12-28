import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import api from '../../../lib/api'
import MyPostsPage from '../MyPostsPage'

vi.mock('../../../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }))

const post = { id: 'p1', caption: 'My new fence', media: [], likeCount: 2, commentCount: 1, createdAt: '2026-12-28T17:00:00.000Z' }

function open() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><MyPostsPage /></MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(api.get).mockImplementation(async (url) => ({ data: { data: String(url).includes('saved') ? [] : [post] } }))
})

it('deletes a post only after a second yes, and says when that failed', async () => {
  vi.mocked(api.delete).mockRejectedValue(new Error('no'))
  open()
  expect(await screen.findByRole('link', { name: /My new fence/ })).toHaveAttribute('href', '/post/p1')
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
  expect(api.delete).not.toHaveBeenCalled()
  fireEvent.click(within(screen.getByRole('group')).getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(api.delete).toHaveBeenCalledTimes(1))
  expect(await screen.findByRole('alert')).toHaveTextContent('The post was not deleted.')
})

it('shows the saved posts, which cannot be deleted here', async () => {
  open()
  fireEvent.click(await screen.findByRole('button', { name: 'Saved' }))
  expect(await screen.findByText('You have not saved any posts yet.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
})
