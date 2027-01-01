import { type RefObject, useState, useEffect, useCallback, useRef } from 'react'
import api from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import { Dialog } from '../ui/dialog/Dialog'
import type { StoryItem, StoryAuthor } from '../../services/socialFeedApi'

interface Story extends StoryItem {
  author?: StoryAuthor
  caption?: string | null
  linkUrl?: string | null
  linkLabel?: string | null
}

interface StoryViewerProps {
  stories: Story[]
  initialIndex?: number
  onClose: () => void
  triggerRef?: RefObject<HTMLElement | null>
}

export default function StoryViewer({ stories, initialIndex = 0, onClose, triggerRef }: StoryViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex)
  const [progress, setProgress] = useState(0)
  const [paused, setPaused] = useState(false)
  const progressRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const storyDuration = 5000
  const me = useAuthStore((state) => state.user?.id)
  const [asking, setAsking] = useState(false)
  const [deleteFailed, setDeleteFailed] = useState(false)

  const currentStory = stories[currentIndex]

  useEffect(() => {
    if (!currentStory || currentStory.viewed) return
    // A guest has no views to keep, and the refused call would send them to the sign-in page.
    if (!useAuthStore.getState().token) return
    api.post(`/stories/${currentStory.id}/view`).catch(() => {})
  }, [currentStory])

  useEffect(() => { setAsking(false); setDeleteFailed(false) }, [currentIndex])

  const startProgress = useCallback(() => {
    if (progressRef.current) clearInterval(progressRef.current)
    const interval = 50
    const step = (interval / storyDuration) * 100
    progressRef.current = setInterval(() => {
      setProgress((prev) => {
        const next = prev + step
        if (next >= 100) {
          if (currentIndex < stories.length - 1) { setCurrentIndex((i) => i + 1); return 0 }
          else { onClose(); return 0 }
        }
        return next
      })
    }, interval)
  }, [currentIndex, stories.length, onClose])

  useEffect(() => {
    if (!paused) startProgress()
    return () => { if (progressRef.current) clearInterval(progressRef.current) }
  }, [currentIndex, paused, startProgress])

  const goToPrevious = () => { if (currentIndex > 0) { setCurrentIndex((i) => i - 1); setProgress(0) } }
  const goToNext = () => { if (currentIndex < stories.length - 1) { setCurrentIndex((i) => i + 1); setProgress(0) } else { onClose() } }

  const handleTap = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const third = rect.width / 3
    if (x < third) goToPrevious()
    else if (x > rect.width - third) goToNext()
    else setPaused((p) => !p)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') goToPrevious()
    if (e.key === 'ArrowRight') goToNext()
  }

  if (!currentStory) return null

  const remove = async () => {
    setDeleteFailed(false)
    try {
      await api.delete(`/stories/${currentStory.id}`)
      onClose()
    } catch {
      setDeleteFailed(true)
    }
  }

  const isVideo = currentStory.mediaUrl.match(/\.(mp4|webm|mov)$/i)

  return (
    <Dialog title="Story viewer" onClose={onClose} returnFocusRef={triggerRef} closeOnBackdrop={false} overlayClassName="z-[9999]" className="relative h-full w-full bg-black flex flex-col cursor-pointer" onDialogClick={handleTap} onDialogKeyDown={handleKeyDown}
      dialogStyle={{ cursor: paused ? 'default' : 'pointer' }}>
      {/* Progress bars */}
      <div className="flex gap-[3px] px-2 pt-2 relative z-10">
        {stories.map((_, i) => (
          <div key={i} className="flex-1 h-0.5 bg-white/30 rounded-sm overflow-hidden">
            <div className="h-full bg-white rounded-sm transition-[width] duration-300" style={{ width: i < currentIndex ? '100%' : i === currentIndex ? `${progress}%` : '0%', transition: i === currentIndex ? 'none' : 'width 0.3s' }} />
          </div>
        ))}
      </div>

      {/* Header */}
      <div className="flex items-center gap-2.5 px-4 py-3 relative z-10">
        <div className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden text-nh-primary"
          style={{ background: currentStory.author?.avatarUrl ? `url(${currentStory.author?.avatarUrl}) center/cover` : undefined }}>
          {!currentStory.author?.avatarUrl && currentStory.author?.displayName?.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1">
          <div className="text-[15px] font-semibold text-white">{currentStory.author?.displayName}</div>
          <div className="text-xs text-white/60">{new Date(currentStory.createdAt).toLocaleDateString()}</div>
        </div>
        {me && currentStory.author?.id === me && (
          <button type="button" onClick={(e) => { e.stopPropagation(); if (asking) void remove(); else { setAsking(true); setPaused(true) } }}
            className={`min-h-11 rounded-full border-0 px-4 text-base font-bold text-white cursor-pointer ${asking ? 'bg-nh-danger' : 'bg-white/15'}`}>
            {asking ? 'Yes, delete' : 'Delete'}
          </button>
        )}
        <button onClick={(e) => { e.stopPropagation(); onClose() }} className="bg-white/15 border-0 rounded-full w-8 h-8 text-white text-lg cursor-pointer flex items-center justify-center leading-none" aria-label="Close">✕</button>
      </div>

      {deleteFailed && <p role="alert" className="relative z-10 px-4 text-base font-bold text-white">The story was not deleted. Try again.</p>}

      {/* Media */}
      <div className="flex-1 flex items-center justify-center relative overflow-hidden">
        {isVideo ? (
          <video src={currentStory.mediaUrl} autoPlay muted loop className="max-w-full max-h-full object-contain" />
        ) : (
          <img src={currentStory.mediaUrl} alt={currentStory.caption || 'Story'} className="max-w-full max-h-full object-contain" />
        )}
        {currentStory.caption && (
          <div className="absolute bottom-0 left-0 right-0 px-4 pt-10 pb-4" style={{ background: 'linear-gradient(transparent, rgba(0,0,0,0.7))' }}>
            <div className="text-sm text-white leading-relaxed">{currentStory.caption}</div>
            {currentStory.linkUrl && (
              <a href={currentStory.linkUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}
                className="inline-block mt-2 bg-nh-primary text-white px-4 py-2 rounded-lg text-[15px] font-semibold no-underline">
                {currentStory.linkLabel || 'Learn More'}
              </a>
            )}
          </div>
        )}
      </div>
    </Dialog>
  )
}
