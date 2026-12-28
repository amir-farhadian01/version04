// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import api from '../lib/api'
import ExplorePosts from './ExplorePosts'

vi.mock('../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() }, getApiError: (_: unknown, words: string) => words }))
afterEach(() => { cleanup(); vi.resetAllMocks() })

const event = (id: string) => ({ id, title: `Event ${id}`, place: 'Hall', start: '2027-01-02T17:00:00Z', allDay: false, free: true, url: null, distanceKm: 5 })
const post = { id: 'p1', type: 'freeWeekend', published: false, events: ['1', '2', '3', '4', '5', '6'].map(event), source: { name: 'City of Toronto', url: 'https://example.com' } }

it('makes a draft, and publishes only the events that were chosen', async () => {
  let posts: object[] = []
  vi.mocked(api.get).mockImplementation(async () => ({ data: { data: posts } }))
  vi.mocked(api.post).mockImplementation(async (url: string) => { posts = [{ ...post, published: url.endsWith('/publish') }]; return { data: {} } })
  render(<ExplorePosts />)
  await screen.findByText('No posts yet.')
  fireEvent.click(screen.getByRole('button', { name: 'New: Free things this weekend' }))
  expect(await screen.findByText('Draft, nobody sees it yet')).toBeTruthy()
  expect(api.post).toHaveBeenCalledWith('/admin/explore-posts', { type: 'freeWeekend' })

  fireEvent.click(screen.getByRole('checkbox', { name: 'Event 6' }))
  expect(screen.getByRole('button', { name: 'Publish' })).toHaveProperty('disabled', true)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Event 1' }))
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
  expect(await screen.findByText('Everybody sees this')).toBeTruthy()
  expect(api.post).toHaveBeenLastCalledWith('/admin/explore-posts/p1/publish', { eventIds: ['2', '3', '4', '5', '6'] })
})

it('says when there is nothing to make a post from', async () => {
  vi.mocked(api.get).mockResolvedValue({ data: { data: [] } })
  vi.mocked(api.post).mockRejectedValue(new Error('409'))
  render(<ExplorePosts />)
  fireEvent.click(await screen.findByRole('button', { name: 'New: Things near Richmond Hill' }))
  expect((await screen.findByRole('alert')).textContent).toBe('Could not make a draft')
})
