import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import FeedFilters from './FeedFilters'

vi.mock('../../lib/api', () => ({ default: { get: vi.fn(async () => ({ data: [{ id: 'c1', name: 'Home' }] })) } }))

function show(over: object = {}) {
  const props = {
    followingOnly: false, onFollowingChange: vi.fn(), city: '', onCityChange: vi.fn(), sort: 'recent' as const, onSortChange: vi.fn(),
    categoryId: undefined, onCategoryChange: vi.fn(), isAuthenticated: true, ...over,
  }
  render(<QueryClientProvider client={new QueryClient()}><FeedFilters {...props} /></QueryClientProvider>)
  return props
}

it('changes the order, the people followed and the category', async () => {
  const props = show()
  fireEvent.change(screen.getByRole('combobox', { name: 'Order of posts' }), { target: { value: 'popular' } })
  fireEvent.click(screen.getByRole('button', { name: 'Following' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Home' }))
  expect(props.onSortChange).toHaveBeenCalledWith('popular')
  expect(props.onFollowingChange).toHaveBeenCalledWith(true)
  expect(props.onCategoryChange).toHaveBeenCalledWith('c1')
})

it('lets a guest clear a category that has no chip', async () => {
  const props = show({ categoryId: 'deep', isAuthenticated: false })
  await screen.findByRole('button', { name: 'Home' })
  fireEvent.click(screen.getByRole('button', { name: 'Clear chosen category' }))
  expect(props.onCategoryChange).toHaveBeenCalledWith(undefined)
})
