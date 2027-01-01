import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Heart, MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import { speak } from '../../i18n'
import { useDeletePost, useMyPosts, useSavedPosts, type FeedPost } from '../../services/socialFeedApi'
import { SMALL_BUTTON, SureButton } from '../business/panel/PanelPage'

/** The words of this page are English until it is in the language files, so its dates are too. */
const { fullDate, number } = speak('en')

const TABS = [
  { key: 'posts', label: 'My posts', empty: 'You have not posted anything yet.' },
  { key: 'stories', label: 'Stories', empty: 'You have no story now. A story stays 24 hours.' },
  { key: 'saved', label: 'Saved', empty: 'You have not saved any posts yet.' },
] as const

function PostRow({ post, own }: { post: FeedPost; own: boolean }) {
  const remove = useDeletePost()
  const photo = post.media?.[0]?.url
  return (
    <li className="space-y-3 rounded-2xl border border-solid border-nh-border p-4 text-lg text-nh-text">
      <Link to={`/post/${post.id}`} className="flex items-start gap-4 text-nh-text no-underline">
        {photo && <img src={photo} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" />}
        <span className="min-w-0">
          <span dir="auto" className="line-clamp-3 break-words font-bold">{post.caption || 'A post without words'}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-4 text-base text-nh-text-secondary">
            {fullDate(new Date(post.createdAt))}
            <span className="flex items-center gap-1"><Heart size={18} role="img" aria-label="Likes" />{number(post.likeCount)}</span>
            <span className="flex items-center gap-1"><MessageCircle size={18} role="img" aria-label="Comments" />{number(post.commentCount)}</span>
          </span>
        </span>
      </Link>
      {own && <SureButton label="Delete" question="Delete this post? It cannot be brought back." keep="No, keep it" disabled={remove.isPending} onSure={() => remove.mutate(post.id)} />}
      {remove.isError && <p role="alert" className="m-0 text-base font-bold text-nh-danger">The post was not deleted. Try again.</p>}
    </li>
  )
}

interface MyStory { id: string; mediaUrl: string; caption: string | null; createdAt: string; _count: { viewers: number } }

function StoryRow({ story }: { story: MyStory }) {
  const queryClient = useQueryClient()
  const remove = useMutation({
    mutationFn: () => api.delete(`/stories/${story.id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['my-stories'] })
      await queryClient.invalidateQueries({ queryKey: ['social'] })
    },
  })
  const video = /\.(mp4|webm|mov)$/i.test(story.mediaUrl)
  return (
    <li className="space-y-3 rounded-2xl border border-solid border-nh-border p-4 text-lg text-nh-text">
      <div className="flex items-start gap-4">
        {video
          ? <video src={story.mediaUrl} controls playsInline className="h-28 w-20 shrink-0 rounded-xl bg-black" />
          : <img src={story.mediaUrl} alt="" className="h-28 w-20 shrink-0 rounded-xl object-cover" />}
        <span className="min-w-0">
          <span dir="auto" className="line-clamp-3 break-words font-bold">{story.caption || 'A story without words'}</span>
          <span className="mt-1 block text-base text-nh-text-secondary">{fullDate(new Date(story.createdAt))} · Seen by {number(story._count.viewers)}</span>
        </span>
      </div>
      <SureButton label="Delete" question="Delete this story?" keep="No, keep it" disabled={remove.isPending} onSure={() => remove.mutate()} />
      {remove.isError && <p role="alert" className="m-0 text-base font-bold text-nh-danger">The story was not deleted. Try again.</p>}
    </li>
  )
}

/** The posts and stories of the person, to look at or delete, and the posts they saved. */
export default function MyPostsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>(TABS[0])
  const mine = useMyPosts()
  const saved = useSavedPosts()
  const me = useAuthStore((state) => state.user?.id)
  const stories = useQuery({
    queryKey: ['my-stories', me],
    enabled: Boolean(me),
    queryFn: async () => (await api.get<{ data: MyStory[] }>(`/stories/user/${me}`)).data,
  })
  const answer = tab.key === 'posts' ? mine : tab.key === 'saved' ? saved : stories
  const posts = tab.key === 'posts' ? mine.data?.data ?? [] : tab.key === 'saved' ? saved.data?.data ?? [] : []
  const shown = tab.key === 'stories' ? stories.data?.data.length ?? 0 : posts.length
  return (
    <div className="px-5 py-6">
      <Link to="/app/profile" className="mb-2 inline-flex min-h-11 items-center gap-2 text-base font-bold text-nh-primary no-underline"><ArrowLeft size={20} aria-hidden="true" />Back</Link>
      <h1 className="mb-5 mt-0 text-3xl font-extrabold leading-tight text-nh-text">My posts</h1>
      <div className="mb-4 flex gap-2">
        {TABS.map((item) => (
          <button key={item.key} type="button" aria-pressed={tab === item} onClick={() => setTab(item)} className={`min-h-12 flex-1 cursor-pointer rounded-xl border-0 px-2 text-base font-bold ${tab === item ? 'bg-nh-primary text-white' : 'bg-nh-surface-elevated text-nh-text'}`}>{item.label}</button>
        ))}
      </div>
      {answer.isLoading && <p role="status" className="py-6 text-lg text-nh-text-secondary">Loading…</p>}
      {answer.isError && (
        <div role="alert" className="py-4 text-lg text-nh-text">
          <p className="mb-3">This did not load.</p>
          <button type="button" onClick={() => void answer.refetch()} className={SMALL_BUTTON}>Try again</button>
        </div>
      )}
      {answer.data && shown === 0 && <p className="py-6 text-lg text-nh-text-secondary">{tab.empty}</p>}
      <ul className="m-0 list-none space-y-4 p-0">
        {tab.key === 'stories'
          ? stories.data?.data.map((story) => <StoryRow key={story.id} story={story} />)
          : posts.map((post) => <PostRow key={post.id} post={post} own={tab.key === 'posts'} />)}
      </ul>
    </div>
  )
}
