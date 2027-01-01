import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import StoriesRow from './StoriesRow'

const group = (id: string, count: number) => ({
  author: { id, displayName: id, avatarUrl: null },
  stories: Array.from({ length: count }, (_, n) => ({ id: `${id}-${n}`, viewed: false })),
})

vi.mock('../../services/socialFeedApi', () => ({
  useStoriesFeed: () => ({ data: [group('anna', 3), group('ben', 1)], isLoading: false, refetch: vi.fn() }),
}))
vi.mock('./StoryViewer', () => ({
  default: ({ stories, initialIndex }: { stories: { id: string; author: { displayName: string } }[]; initialIndex: number }) => <p>open: {stories[initialIndex]!.id} by {stories[initialIndex]!.author.displayName}</p>,
}))

it('opens the first story of the person that was chosen', () => {
  render(<StoriesRow />)
  fireEvent.click(screen.getByRole('button', { name: "View ben's story" }))
  expect(screen.getByText('open: ben-0 by ben')).toBeInTheDocument()
})
