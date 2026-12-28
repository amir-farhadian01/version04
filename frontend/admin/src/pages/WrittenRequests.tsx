import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import api, { getApiError } from '../lib/api'

interface WaitingRequest {
  id: string
  description: string
  photos: string[]
  job: string | null
  address: string
  placeKnown: boolean
  scheduleFlexibility: string
  scheduledAt: string | null
  submittedAt: string
  askedBefore: string[]
  forBusiness: { text: string; area: string }
  customer: { name: string; email: string; phone: string | null }
}
interface Business { packageId: string; packageName: string; price: number; currency: string; service: string; business: string; distanceKm: number | null }

const FIELD = 'min-h-11 w-full rounded-xl border border-nh-admin-border bg-nh-admin-bg px-4 text-sm text-nh-admin-text'
const time = (value: string) => new Date(value).toLocaleString('en-CA', { timeZone: 'America/Toronto', dateStyle: 'medium', timeStyle: 'short' })
const whenOf = ({ scheduleFlexibility, scheduledAt }: WaitingRequest) =>
  scheduledAt ? time(scheduledAt) : scheduleFlexibility === 'this_week' ? 'This week' : 'As soon as possible'

/** Finds the business for one request. */
function Connect({ request, onDone }: { request: WaitingRequest; onDone: () => void }) {
  const [search, setSearch] = useState('')
  const [found, setFound] = useState<Business[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [text, setText] = useState(request.forBusiness.text)
  const [area, setArea] = useState(request.forBusiness.area)

  useEffect(() => {
    let old = false
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get<{ data: Business[] }>(`/admin/written-requests/${request.id}/businesses`, { params: { q: search } })
        if (!old) { setFound(data.data); setError(null) }
      } catch (err) {
        if (!old) setError(getApiError(err, 'Could not load the businesses'))
      }
    }, 300)
    return () => { old = true; clearTimeout(timer) }
  }, [request.id, search])

  const connect = async (business: Business) => {
    setBusy(true)
    try {
      await api.post(`/admin/written-requests/${request.id}/connect`, { packageId: business.packageId, text, area })
      onDone()
    } catch (err) {
      setError(getApiError(err, 'Could not connect the request'))
      setBusy(false)
    }
  }

  return (
    <div className="mt-4 space-y-3 border-t border-nh-admin-border pt-4">
      <div>
        <label htmlFor={`text-${request.id}`} className="text-sm font-bold text-nh-admin-text">What the business reads before the customer confirms</label>
        <p className="mb-2 text-sm text-nh-admin-text-secondary">Take out the street, names and phone numbers. Look at the photos too.</p>
        <textarea id={`text-${request.id}`} dir="auto" rows={3} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} className={`${FIELD} py-3`} />
      </div>
      <input aria-label="Area, such as Richmond Hill" placeholder="Area, such as Richmond Hill" maxLength={100} value={area} onChange={(event) => setArea(event.target.value)} className={FIELD} />
      <input aria-label="Search a business or service" placeholder="Search a business or service" value={search} onChange={(event) => setSearch(event.target.value)} className={FIELD} />
      {!request.placeKnown && <p className="mt-2 text-sm text-nh-admin-warning">The place was not found, so distances are not known. Check the address yourself.</p>}
      {error && <p role="alert" className="mt-2 text-sm text-nh-admin-danger">{error}</p>}
      {found?.length === 0 && <p className="mt-3 text-sm text-nh-admin-text-secondary">No verified business with a fixed price found.</p>}
      <ul className="mt-2 divide-y divide-nh-admin-border">
        {found?.map((business) => (
          <li key={business.packageId} className="flex items-center justify-between gap-4 py-3">
            <div className="min-w-0 text-sm">
              <p className="font-bold text-nh-admin-text">{business.business}{business.distanceKm != null && ` · ${business.distanceKm.toFixed(1)} km`}</p>
              <p className="text-nh-admin-text-secondary">{business.service}: {business.packageName}, {business.currency} {business.price.toFixed(2)}</p>
            </div>
            <button type="button" disabled={busy || text.trim().length < 3} onClick={() => void connect(business)} aria-label={`Connect to ${business.business}, ${business.packageName}`}
              className="min-h-11 shrink-0 rounded-xl bg-nh-admin-primary px-4 text-sm font-bold text-white disabled:opacity-50">Connect</button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function WrittenRequests() {
  const [requests, setRequests] = useState<WaitingRequest[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<{ data: WaitingRequest[] }>('/admin/written-requests')
      setRequests(data.data)
      setError(null)
    } catch (err) {
      setError(getApiError(err, 'Could not load the requests'))
    }
  }, [])
  useEffect(() => { void load() }, [load])

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-nh-admin-text">Requests to connect</h1>
          <p className="mt-1 text-sm text-nh-admin-text-secondary">Jobs people wrote in their own words. Choose a business; the customer then confirms it.</p>
        </div>
        <button type="button" onClick={() => void load()} className="flex min-h-11 items-center gap-2 rounded-xl border border-nh-admin-border bg-nh-admin-surface px-4 text-sm text-nh-admin-text"><RefreshCw aria-hidden="true" className="h-4 w-4" /> Refresh</button>
      </div>
      {error && <p role="alert" className="rounded-2xl border border-nh-admin-danger/30 bg-nh-admin-danger-bg p-4 text-sm text-nh-admin-danger">{error}</p>}
      {requests?.length === 0 && <p className="text-sm text-nh-admin-text-secondary">No request is waiting.</p>}
      {requests?.map((request) => (
        <article key={request.id} className="rounded-2xl border border-nh-admin-border bg-nh-admin-surface p-5">
          <p dir="auto" className="whitespace-pre-wrap text-lg font-bold text-nh-admin-text">{request.description}</p>
          <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm text-nh-admin-text sm:grid-cols-2">
            {([['Kind', request.job ?? 'Not chosen'], ['When', whenOf(request)], ['Address', request.address], ['Sent', time(request.submittedAt)], ['Customer', request.customer.name], ['Contact', [request.customer.phone, request.customer.email].filter(Boolean).join(' · ')]] as const).map(([name, value]) => (
              <div key={name} className="flex gap-2"><dt className="shrink-0 text-nh-admin-text-secondary">{name}:</dt><dd dir="auto" className="min-w-0 break-words">{value}</dd></div>
            ))}
          </dl>
          {request.askedBefore.length > 0 && <p className="mt-3 text-sm text-nh-admin-warning">Did not work out before: {request.askedBefore.join(', ')}</p>}
          {request.scheduledAt && new Date(request.scheduledAt) < new Date() && <p className="mt-3 text-sm text-nh-admin-warning">The chosen time has passed. Ask the customer to write a new request.</p>}
          {request.photos.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {request.photos.map((url, index) => <a key={url} href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt={`Sent by the customer, ${index + 1}`} className="h-24 w-24 rounded-xl object-cover" /></a>)}
            </div>
          )}
          {open === request.id
            ? <Connect request={request} onDone={() => { setOpen(null); void load() }} />
            : <button type="button" onClick={() => setOpen(request.id)} className="mt-4 min-h-11 rounded-xl bg-nh-admin-primary px-4 text-sm font-bold text-white">Find a business</button>}
        </article>
      ))}
    </div>
  )
}
