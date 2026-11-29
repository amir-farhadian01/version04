import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useRef, useState, type RefObject } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CommentsSheet from './CommentsSheet'
import CreatePostModal from './CreatePostModal'
import StoriesRow from './StoriesRow'
import StoryViewer from './StoryViewer'

vi.mock('../../store/authStore', () => ({
  useAuthStore: () => ({ user: { id: 'user-1' } }),
}))

vi.mock('../../lib/api', () => ({ default: { get: vi.fn() } }))

vi.mock('../../services/socialFeedApi', () => ({
  usePostComments: () => ({ data: { data: [] }, isLoading: false, error: null }),
  useCreateComment: () => ({ mutateAsync: vi.fn() }),
  useDeleteComment: () => ({ mutateAsync: vi.fn() }),
  useToggleCommentLike: () => ({ mutateAsync: vi.fn() }),
  usePostReplies: () => ({ data: { data: [] } }),
  useCreateReply: () => ({ mutateAsync: vi.fn() }),
  useCreatePost: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useStoriesFeed: () => ({
    data: [{ author: { id: 'author-1', displayName: 'Ava', avatarUrl: null }, stories: [{
      id: 'story-1', mediaUrl: 'https://example.test/story.jpg', thumbnailUrl: null, mediaType: 'image', duration: 5, viewCount: 0,
      createdAt: '2026-01-01T00:00:00.000Z', expiresAt: '2026-01-02T00:00:00.000Z', viewed: true,
    }] }],
    isLoading: false,
    refetch: vi.fn(),
  }),
}))

type SocialDialog = (props: { onClose: () => void; triggerRef: RefObject<HTMLButtonElement | null> }) => React.ReactNode

function DialogFixture({ renderDialog }: { renderDialog: SocialDialog }) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  return (
    <main>
      <button ref={triggerRef} type="button" onClick={() => setOpen(true)}>Open social dialog</button>
      {open && renderDialog({ onClose: () => setOpen(false), triggerRef })}
    </main>
  )
}

async function expectsEscapeToCloseAndRestore(renderDialog: SocialDialog) {
  render(<DialogFixture renderDialog={renderDialog} />)
  const trigger = screen.getByRole('button', { name: 'Open social dialog' })
  fireEvent.click(trigger)
  expect(await screen.findByRole('dialog')).toHaveAttribute('aria-modal', 'true')
  fireEvent.keyDown(document, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(trigger).toHaveFocus()
}

afterEach(() => {
  document.getElementById('neighborly-dialog-overlay-root')?.replaceChildren()
})

describe('social dialogs', () => {
  it('opens CommentsSheet and restores the explicit trigger after Escape', async () => {
    await expectsEscapeToCloseAndRestore(({ onClose, triggerRef }) => <CommentsSheet postId="post-1" onClose={onClose} triggerRef={triggerRef} />)
  })

  it('opens CreatePostModal and restores the explicit trigger after Escape', async () => {
    await expectsEscapeToCloseAndRestore(({ onClose, triggerRef }) => <CreatePostModal onClose={onClose} triggerRef={triggerRef} />)
  })

  it('opens StoryViewer with modal semantics and restores the explicit trigger after Escape', async () => {
    await expectsEscapeToCloseAndRestore(({ onClose, triggerRef }) => (
      <StoryViewer onClose={onClose} triggerRef={triggerRef} stories={[{
        id: 'story-1', mediaUrl: 'https://example.test/story.jpg', thumbnailUrl: null, mediaType: 'image', duration: 5, viewCount: 0,
        createdAt: '2026-01-01T00:00:00.000Z', expiresAt: '2026-01-02T00:00:00.000Z', viewed: true,
        author: { id: 'author-1', displayName: 'Ava', avatarUrl: null },
      }]} />
    ))
  })

  it('restores focus to the real StoriesRow trigger after an unfocused click', async () => {
    render(<StoriesRow />)
    const trigger = screen.getByRole('button', { name: "View Ava's story" })
    fireEvent.click(trigger)
    await screen.findByRole('dialog', { name: 'Story viewer' })
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(trigger).toHaveFocus()
  })
})
