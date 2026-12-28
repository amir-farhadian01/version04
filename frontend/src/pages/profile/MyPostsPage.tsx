import { useState } from 'react'
import { ArrowLeft, Heart, MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { speak } from '../../i18n'
import { useDeletePost, useMyPosts, useSavedPosts, type FeedPost } from '../../services/socialFeedApi'
import { SMALL_BUTTON, SureButton } from '../business/panel/PanelPage'

/** The words of this page are English until it is in the language files, so its dates are too. */
const { fullDate, number } = speak('en')

const TABS = [
  { key: 'posts', label: 'My posts', empty: 'You have not posted anything yet.' },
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

/** The posts of the person, to look at or delete, and those they saved. */
export default function MyPostsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>(TABS[0])
  const mine = useMyPosts()
  const saved = useSavedPosts()
  const answer = tab.key === 'posts' ? mine : saved
  const posts = answer.data?.data ?? []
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
          <p className="mb-3">Your posts did not load.</p>
          <button type="button" onClick={() => void answer.refetch()} className={SMALL_BUTTON}>Try again</button>
        </div>
      )}
      {answer.data && posts.length === 0 && <p className="py-6 text-lg text-nh-text-secondary">{tab.empty}</p>}
      <ul className="m-0 list-none space-y-4 p-0">{posts.map((post) => <PostRow key={post.id} post={post} own={tab.key === 'posts'} />)}</ul>
    </div>
  )
}
