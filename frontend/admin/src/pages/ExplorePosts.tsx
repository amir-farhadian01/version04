import { useCallback, useEffect, useState } from 'react'
import api, { getApiError } from '../lib/api'

interface PickedEvent { id: string; title: string; place: string; start: string; allDay: boolean; free: boolean; url: string | null; distanceKm: number }
interface ExplorePost { id: string; type: PostType; published: boolean; events: PickedEvent[]; source: { name: string; url: string } }

const TYPES = { freeWeekend: 'Free things this weekend', freeWeek: 'Free things in the next days', closest: 'Things near Richmond Hill' }
type PostType = keyof typeof TYPES
const MOST = 5
const FEWEST = 2
const time = ({ start, allDay }: PickedEvent) => new Date(start).toLocaleString('en-CA', { timeZone: 'America/Toronto', weekday: 'short', month: 'short', day: 'numeric', ...(allDay ? {} : { hour: 'numeric', minute: '2-digit' }) })

function Post({ post, onChange, onError }: { post: ExplorePost; onChange: () => Promise<void>; onError: (words: string) => void }) {
  const [chosen, setChosen] = useState(() => post.events.slice(0, MOST).map((event) => event.id))
  const [busy, setBusy] = useState(false)
  const act = async (work: () => Promise<unknown>, words: string) => {
    setBusy(true)
    try {
      await work()
      await onChange()
    } catch (err) {
      onError(getApiError(err, words))
    } finally {
      setBusy(false)
    }
  }
  const ready = chosen.length >= FEWEST && chosen.length <= MOST

  return (
    <article className="rounded-2xl border border-nh-admin-border bg-nh-admin-surface p-5">
      <p className={`text-sm font-bold ${post.published ? 'text-nh-admin-success' : 'text-nh-admin-warning'}`}>{post.published ? 'Everybody sees this' : 'Draft, nobody sees it yet'}</p>
      <h2 className="text-lg font-bold text-nh-admin-text">{post.published ? post.events.length : chosen.length} · {TYPES[post.type]}</h2>
      <ul className="mt-2 divide-y divide-nh-admin-border">
        {post.events.map((event) => (
          <li key={event.id} className="py-2.5 text-sm text-nh-admin-text">
            <label className="flex min-h-11 items-center gap-3">
              {!post.published && (
                <input type="checkbox" className="h-5 w-5 shrink-0" aria-label={event.title} checked={chosen.includes(event.id)}
                  onChange={(change) => setChosen(change.target.checked ? [...chosen, event.id] : chosen.filter((id) => id !== event.id))} />
              )}
              <span className="min-w-0">
                <span className="block font-bold">{event.title}</span>
                <span className="block text-nh-admin-text-secondary">{time(event)} · {event.free ? 'Free · ' : ''}{event.distanceKm.toFixed(0)} km · {event.place}</span>
                {event.url && <a href={event.url} target="_blank" rel="noopener noreferrer" className="text-nh-admin-primary underline">Check the page of the organizer</a>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-nh-admin-text-secondary">Source: {post.source.name}</p>
      {!post.published && !ready && <p className="mt-2 text-sm text-nh-admin-warning">Choose {FEWEST} to {MOST} events.</p>}
      <div className="mt-3 flex gap-3">
        {!post.published && (
          <button type="button" disabled={busy || !ready} onClick={() => void act(() => api.post(`/admin/explore-posts/${post.id}/publish`, { eventIds: chosen }), 'Could not publish the post')}
            className="min-h-11 rounded-xl bg-nh-admin-primary px-4 text-sm font-bold text-white disabled:opacity-50">Publish</button>
        )}
        <button type="button" disabled={busy} onClick={() => void act(() => api.delete(`/admin/explore-posts/${post.id}`), 'Could not remove the post')}
          className="min-h-11 rounded-xl border border-nh-admin-border px-4 text-sm text-nh-admin-text disabled:opacity-50">{post.published ? 'Take it down' : 'Throw away'}</button>
      </div>
    </article>
  )
}

/** Posts in the name of the app. They are filled from the event list; a person looks at them before anybody else. */
export default function ExplorePosts() {
  const [posts, setPosts] = useState<ExplorePost[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [drafting, setDrafting] = useState(false)

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<{ data: ExplorePost[] }>('/admin/explore-posts')
      setPosts(data.data)
      setError(null)
    } catch (err) {
      setError(getApiError(err, 'Could not load the posts'))
    }
  }, [])
  useEffect(() => { void load() }, [load])

  const draft = async (type: PostType) => {
    setDrafting(true)
    try {
      await api.post('/admin/explore-posts', { type })
      await load()
    } catch (err) {
      setError(getApiError(err, 'Could not make a draft'))
    } finally {
      setDrafting(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <div>
        <h1 className="text-3xl font-black text-nh-admin-text">Explorer posts</h1>
        <p className="mt-1 text-sm text-nh-admin-text-secondary">Make a draft from the city's event list, check it, then publish it. The title appears in the language of the reader.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        {(Object.keys(TYPES) as PostType[]).map((type) => (
          <button key={type} type="button" disabled={drafting} onClick={() => void draft(type)}
            className="min-h-11 rounded-xl border border-nh-admin-border bg-nh-admin-surface px-4 text-sm font-bold text-nh-admin-text disabled:opacity-50">New: {TYPES[type]}</button>
        ))}
      </div>
      {error && <p role="alert" className="rounded-2xl border border-nh-admin-danger/30 bg-nh-admin-danger-bg p-4 text-sm text-nh-admin-danger">{error}</p>}
      {posts?.length === 0 && <p className="text-sm text-nh-admin-text-secondary">No posts yet.</p>}
      {posts?.map((post) => <Post key={`${post.id}${post.published}`} post={post} onChange={load} onError={setError} />)}
    </div>
  )
}
