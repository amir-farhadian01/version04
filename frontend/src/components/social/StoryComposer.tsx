import { useEffect, useState, type ChangeEvent, type RefObject } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { apiErrorMessage } from '../../lib/apiError'
import { MEDIA_ACCEPT, mediaProblem, uploadMedia } from '../../services/upload'
import { Dialog } from '../ui/dialog/Dialog'

/** Choose a photo or a video, look at it, publish it for 24 hours. */
export default function StoryComposer({ onClose, returnFocusRef }: { onClose: () => void; returnFocusRef?: RefObject<HTMLElement | null> }) {
  const queryClient = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [caption, setCaption] = useState('')
  const [followersOnly, setFollowersOnly] = useState(false)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const publish = useMutation({
    mutationFn: async (chosen: File) => {
      const mediaUrl = await uploadMedia(chosen)
      await api.post('/stories', { mediaUrl, caption: caption.trim() || undefined, visibility: followersOnly ? 'FOLLOWERS_ONLY' : 'PUBLIC' })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['social'] })
      await queryClient.invalidateQueries({ queryKey: ['my-stories'] })
      onClose()
    },
    onError: (error) => setProblem(apiErrorMessage(error, 'Your story was not published. Try again.')),
  })

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0]
    event.target.value = ''
    if (!chosen) return
    const wrong = mediaProblem(chosen)
    setProblem(wrong ?? '')
    if (!wrong) setFile(chosen)
  }

  return (
    <Dialog title="New story" onClose={onClose} returnFocusRef={returnFocusRef} closeOnBackdrop={false} overlayClassName="z-[9999]" className="relative max-h-full w-full max-w-md space-y-3 overflow-auto rounded-2xl bg-nh-surface p-5 text-nh-text">
      <div className="flex items-center justify-between">
        <h2 className="m-0 text-2xl font-extrabold">New story</h2>
        <button type="button" onClick={onClose} className="min-h-11 rounded-xl border-0 bg-nh-surface-elevated px-4 text-base font-bold text-nh-text cursor-pointer">Close</button>
      </div>
      {file && preview && (file.type.startsWith('video/')
        ? <video src={preview} controls playsInline className="max-h-72 w-full rounded-xl bg-black" />
        : <img src={preview} alt="Your story" className="max-h-72 w-full rounded-xl object-contain" />)}
      <label className="flex min-h-14 w-full items-center justify-center rounded-xl border-2 border-dashed border-nh-border-elevated text-lg font-bold text-nh-primary cursor-pointer focus-within:ring-4 focus-within:ring-nh-primary/30">
        {file ? 'Choose another' : 'Choose a photo or video'}
        <input type="file" accept={MEDIA_ACCEPT} onChange={choose} className="sr-only" />
      </label>
      <label className="block text-base font-bold">Words (not required)
        <input value={caption} maxLength={500} onChange={(event) => setCaption(event.target.value)} className="mt-1 w-full rounded-xl border border-nh-border-elevated bg-nh-surface px-4 py-3 text-lg font-normal text-nh-text" />
      </label>
      <label className="flex min-h-11 items-center gap-3 text-base">
        <input type="checkbox" checked={followersOnly} onChange={(event) => setFollowersOnly(event.target.checked)} className="h-5 w-5" />
        Only for my followers
      </label>
      {problem && <p role="alert" className="m-0 text-base font-bold text-nh-danger">{problem}</p>}
      <button type="button" disabled={!file || publish.isPending} onClick={() => { if (file) { setProblem(''); publish.mutate(file) } }}
        className="min-h-14 w-full rounded-xl border-0 bg-nh-primary text-lg font-bold text-white cursor-pointer disabled:opacity-60">
        {publish.isPending ? 'Publishing…' : 'Publish for 24 hours'}
      </button>
    </Dialog>
  )
}
