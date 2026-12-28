import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Check, ChevronRight, LocateFixed, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AuthField } from '../../components/auth/AuthField.js'
import { FormAlert, SubmitButton } from '../../components/auth/SubmitButton.js'
import { apiErrorMessage } from '../../lib/apiError.js'
import { createBusiness, currentPlace, findPlace, getMyBusiness, type MyBusiness, type Place } from '../../services/myBusiness.js'
import { useAuthStore } from '../../store/authStore.js'

const TYPES = [
  { value: 'solo', title: 'Just me', text: 'I do the work myself' },
  { value: 'business', title: 'A company', text: 'Registered, or with a team' },
] as const

function BusinessForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const [name, setName] = useState('')
  const [type, setType] = useState<'solo' | 'business'>('solo')
  const [phone, setPhone] = useState('')
  const [about, setAbout] = useState('')
  const [query, setQuery] = useState('')
  const [place, setPlace] = useState<Place | null>(null)
  const [placeError, setPlaceError] = useState('')
  const [nameError, setNameError] = useState('')
  const [finding, setFinding] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function locate(find: () => Promise<Place>, problem: string) {
    setFinding(true)
    setPlaceError('')
    try {
      setPlace(await find())
    } catch (err) {
      setPlace(null)
      setPlaceError(apiErrorMessage(err, problem))
    } finally {
      setFinding(false)
    }
  }
  const search = () => {
    if (query.trim().length < 3) return setPlaceError('Enter a postal code or an address.')
    return locate(() => findPlace(query.trim()), 'We could not find this place. Try a street with its city, or use your current place.')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setNameError(name.trim() ? '' : 'Enter the name of your business.')
    if (!place) setPlaceError('Choose where you work, so customers near you can book you.')
    if (!name.trim() || !place) return
    setSaving(true)
    setError('')
    try {
      await createBusiness({
        name: name.trim(), type, phone: phone.trim() || null, about: about.trim() || null,
        location: { lat: place.lat, lng: place.lng },
      })
      await onCreated()
    } catch (err) {
      setError(apiErrorMessage(err, 'Your business was not saved. Please try again.'))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <fieldset disabled={saving} className="space-y-5">
        <p className="text-base text-nh-text-secondary">Tell us about your work. You can add prices and photos later.</p>
        {error && <FormAlert message={error} />}
        <AuthField label="Name of your business" value={name} maxLength={120} autoComplete="organization"
          onChange={(e) => { setName(e.target.value); setNameError('') }} error={nameError} />

        <fieldset>
          <legend className="mb-1.5 text-[13px] font-semibold text-nh-text-secondary">Who does the work?</legend>
          <div className="grid grid-cols-2 gap-3">
            {TYPES.map((option) => (
              <label key={option.value} className={`cursor-pointer rounded-xl border-2 p-3 focus-within:ring-4 focus-within:ring-nh-primary/15 ${type === option.value ? 'border-nh-primary bg-nh-primary/10' : 'border-nh-border-elevated bg-nh-surface'}`}>
                <input type="radio" name="type" value={option.value} checked={type === option.value} onChange={() => setType(option.value)} className="sr-only" />
                <span className="block text-base font-bold text-nh-text">{option.title}</span>
                <span className="block text-sm text-nh-text-secondary">{option.text}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="space-y-2">
          <AuthField label="Where do you work?" placeholder="Postal code, like M6P 1A1" value={query} autoComplete="postal-code"
            onChange={(e) => { setQuery(e.target.value); setPlace(null); setPlaceError('') }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void search() } }}
            error={placeError}
            hint="Customers see only the area, never your exact place. We look it up at OpenStreetMap."
            trailing={<button type="button" onClick={search} disabled={finding} className="min-h-11 px-2 text-base font-bold text-nh-primary disabled:opacity-60">{finding ? 'Finding…' : 'Find'}</button>} />
          {place
            ? <p role="status" className="flex items-center gap-2 text-base font-semibold text-nh-text"><MapPin size={18} className="shrink-0 text-nh-success" aria-hidden="true" />{place.label}</p>
            : <button type="button" disabled={finding} onClick={() => locate(currentPlace, 'We could not read your place. Enter your postal code.')}
                className="flex min-h-11 items-center gap-2 text-base font-semibold text-nh-primary disabled:opacity-60">
                <LocateFixed size={18} aria-hidden="true" /> Use my current place
              </button>}
        </div>

        <AuthField label="Phone for customers (optional)" type="tel" autoComplete="tel" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)}
          hint="Shown only after a booking is confirmed." />
        <div>
          <label htmlFor="business-about" className="mb-1.5 block text-[13px] font-semibold text-nh-text-secondary">What do you do? (optional)</label>
          <textarea id="business-about" rows={3} maxLength={5000} value={about} onChange={(e) => setAbout(e.target.value)}
            className="w-full rounded-xl border border-nh-border-elevated bg-nh-surface px-4 py-3 text-base text-nh-text outline-none focus:border-nh-primary focus:ring-4 focus:ring-nh-primary/15" />
        </div>
        <SubmitButton loading={saving} loadingText="Saving…">Create my business</SubmitButton>
      </fieldset>
    </form>
  )
}

function Step({ done, number, title, text, to }: { done: boolean; number: number; title: string; text: ReactNode; to?: string }) {
  const body = (
    <>
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-base font-bold ${done ? 'bg-nh-success/15 text-nh-success' : 'bg-nh-primary/15 text-nh-primary'}`}>
        {done ? <Check size={18} aria-label="Done" /> : number}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold text-nh-text">{title}</span>
        <span className="block text-base text-nh-text-secondary">{text}</span>
      </span>
      {to && <ChevronRight size={20} className="shrink-0 text-nh-text-muted" aria-hidden="true" />}
    </>
  )
  const className = 'flex items-center gap-3 rounded-nh-card border border-nh-border bg-nh-surface p-4'
  return <li>{to ? <Link to={to} className={`${className} no-underline hover:border-nh-primary`}>{body}</Link> : <div className={className}>{body}</div>}</li>
}

const OPEN = 'mt-5 flex min-h-12 items-center justify-center rounded-nh-btn bg-nh-primary text-base font-bold text-white no-underline hover:bg-nh-primary-hover'

function NextSteps({ business, onStart }: { business: MyBusiness; onStart: () => void }) {
  const waiting = !business.verified && business.review === 'pending'
  const again = business.review === 'rejected' || business.review === 'resubmit_requested'
  const review = business.verified ? 'Verified.'
    : waiting ? 'We are checking your documents.'
    : again ? `Please send your documents again.${business.reviewNote ? ` ${business.reviewNote}` : ''}`
    : 'First your ID, then your business documents. Customers can book you once we have checked both.'
  if (!business.isOwner) {
    return (
      <>
        <p className="mb-4 text-base text-nh-text-secondary">You work at {business.name}.</p>
        <Link to={`/business/${business.id}`} className={OPEN}>Open {business.name}</Link>
        <button type="button" onClick={onStart} className="mt-3 min-h-12 w-full rounded-nh-btn border border-nh-border-elevated text-base font-bold text-nh-primary">Start your own business</button>
      </>
    )
  }
  return (
    <>
      <p className="mb-4 text-base text-nh-text-secondary">
        {business.verified && business.hasPackage ? 'Customers can book the services you have added.' : 'Your business is saved. Customers can book it after these steps.'}
      </p>
      <ol className="space-y-3">
        <Step done number={1} title={business.name} text="Your business is created." />
        <Step done={business.verified} number={2} title="Get verified" text={review} to={business.verified || waiting ? undefined : '/profile/kyc'} />
        <Step done={business.hasPackage} number={3} title="Services and prices" text="Add what customers can book, with a fixed price." to={`/business/${business.id}/packages`} />
      </ol>
      <Link to={`/business/${business.id}`} className={OPEN}>Open my business</Link>
    </>
  )
}

/** A person starts a business here, and sees afterwards what is left before customers can book it. */
export default function UpgradeToBusiness() {
  const refreshUser = useAuthStore((state) => state.refreshUser)
  const [business, setBusiness] = useState<MyBusiness | null>(null)
  const [starting, setStarting] = useState(false)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')

  const load = useCallback(async () => {
    try {
      setBusiness(await getMyBusiness())
      setState('ready')
    } catch {
      setState('error')
    }
  }, [])
  useEffect(() => { void load() }, [load])

  return (
    <div className="mx-auto w-full max-w-xl px-[18px] pb-10 pt-5">
      <h1 className="mb-2 text-2xl font-extrabold text-nh-text">{business && !starting ? 'My business' : 'Start your business'}</h1>
      {state === 'loading' && <p role="status" className="text-base text-nh-text-secondary">Loading…</p>}
      {state === 'error' && (
        <div role="alert" className="text-base text-nh-text">
          <p>We could not load your business.</p>
          <button type="button" onClick={() => { setState('loading'); void load() }} className="min-h-11 font-bold text-nh-primary">Try again</button>
        </div>
      )}
      {state === 'ready' && (business && !starting
        ? <NextSteps business={business} onStart={() => setStarting(true)} />
        // The account then belongs to a business, which opens the business pages.
        : <BusinessForm onCreated={async () => { await refreshUser(); await load(); setStarting(false) }} />)}
    </div>
  )
}
