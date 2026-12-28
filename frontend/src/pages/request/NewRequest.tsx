import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Camera, CheckCircle2, X } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { JOBS } from '../../components/home/JobTiles'
import { neighbourhoodTime, useLanguage, type WordKey } from '../../i18n'
import api from '../../lib/api'
import { apiErrorCode } from '../../lib/apiError'
import { signInPath } from '../../lib/authRedirect'
import { useAuthStore } from '../../store/authStore'
import { useRequestDraft, type When } from '../../store/requestDraft'

const MOST_PHOTOS = 4
/** Without HEIC a phone gives a JPEG, which the server can clean and every browser can show. */
const PHOTO_TYPES = 'image/jpeg,image/png,image/webp,image/gif,image/avif'
const WHEN: { value: When; label: WordKey }[] = [
  { value: 'asap', label: 'request.asap' },
  { value: 'this_week', label: 'request.thisWeek' },
  { value: 'specific', label: 'request.specific' },
]
const FIELD = 'w-full rounded-xl border border-nh-border-elevated bg-nh-surface px-4 py-3 text-lg text-nh-text placeholder:text-nh-text-secondary'

class PhotoError extends Error {}
/** A photo that was sent already is not sent again when the request is tried again. */
const sent = new WeakMap<File, string>()

async function sendPhoto(photo: File): Promise<string> {
  const known = sent.get(photo)
  if (known) return known
  const form = new FormData()
  form.append('file', photo)
  try {
    const { data } = await api.post<{ url: string }>('/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } })
    if (!/\.(jpg|png|webp|gif|avif)$/.test(data.url)) throw new PhotoError()
    sent.set(photo, data.url)
    return data.url
  } catch (error) {
    if (apiErrorCode(error) === 'FILE_TYPE_NOT_ALLOWED') throw new PhotoError()
    throw error
  }
}

function PhotoPreview({ photo, label, onRemove }: { photo: File; label: string; onRemove: () => void }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const made = URL.createObjectURL(photo)
    setUrl(made)
    return () => URL.revokeObjectURL(made)
  }, [photo])
  return (
    <span className="relative h-20 w-20 overflow-hidden rounded-xl bg-nh-surface-elevated">
      {url && <img src={url} alt="" className="h-full w-full object-cover" />}
      <button type="button" onClick={onRemove} aria-label={label} className="absolute end-0 top-0 grid h-11 w-11 place-items-start justify-items-end border-0 bg-transparent p-1 cursor-pointer">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-nh-ink text-white"><X size={18} aria-hidden="true" /></span>
      </button>
    </span>
  )
}

export default function NewRequest() {
  const { t, number, dir, language } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const job = JOBS.find((one) => one.job === params.get('job'))?.job
  const token = useAuthStore((state) => state.token)
  const userId = useAuthStore((state) => state.user?.id ?? null)
  const { text, when, time, address, photos, owner, change, clear } = useRequestDraft()
  const ofSomebodyElse = owner !== null && owner !== userId
  useEffect(() => { if (ofSomebodyElse) clear() }, [ofSomebodyElse, clear])
  const [problem, setProblem] = useState<{ field: 'text' | 'time' | 'address'; words: WordKey } | null>(null)

  const send = useMutation({
    mutationFn: async () => {
      const urls: string[] = []
      for (const photo of photos) urls.push(await sendPhoto(photo))
      const body = { text: text.trim(), job, photos: urls, when, scheduledAt: when === 'specific' ? neighbourhoodTime(time).toISOString() : undefined, address: address.trim() }
      return (await api.post<{ data: { id: string } }>('/written-requests', body)).data.data.id
    },
    onSuccess: clear,
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (send.isPending) return
    const found = text.trim().length < 3 ? { field: 'text', words: 'request.textShort' } as const
      : when === 'specific' && !(neighbourhoodTime(time).getTime() > Date.now()) ? { field: 'time', words: 'request.timePast' } as const
        : address.trim().length < 3 ? { field: 'address', words: 'request.addressShort' } as const : null
    setProblem(found)
    if (found) return document.getElementById(`request-${found.field}`)?.focus()
    if (!token) return navigate(signInPath(location))
    send.mutate()
  }

  const errorOf = (field: 'text' | 'time' | 'address') => (problem?.field === field ? <p id={`request-${field}-problem`} role="alert" className="mt-1.5 text-base font-bold text-nh-danger">{t(problem.words)}</p> : null)
  const wrong = (field: 'text' | 'time' | 'address') => (problem?.field === field ? { 'aria-invalid': true, 'aria-describedby': `request-${field}-problem` } : {})
  const failure = useMemo((): WordKey => (send.error instanceof PhotoError ? 'request.photoFailed' : apiErrorCode(send.error) === 'TOO_MANY_OPEN' ? 'request.tooMany' : 'request.failed'), [send.error])

  if (ofSomebodyElse) return null

  if (send.isSuccess) {
    return (
      <div dir={dir} lang={language} role="status" className="px-5 py-10">
        <CheckCircle2 size={56} aria-hidden="true" className="text-nh-success" />
        <h1 className="mt-4 text-3xl font-extrabold leading-tight text-nh-text">{t('request.sentTitle')}</h1>
        <p className="mt-3 text-lg text-nh-text-secondary">{t('request.sentNote')}</p>
        <Link to={`/orders/${send.data}`} className="mt-7 flex min-h-14 items-center justify-center rounded-xl bg-nh-primary px-5 text-lg font-bold text-white no-underline">{t('request.sentOpen')}</Link>
        <Link to="/" className="mt-2 flex min-h-14 items-center justify-center text-lg font-bold text-nh-primary no-underline">{t('request.sentHome')}</Link>
      </div>
    )
  }

  return (
    <form dir={dir} lang={language} onSubmit={submit} noValidate className="space-y-7 px-5 py-6">
      <div>
        <h1 className="text-3xl font-extrabold leading-tight text-nh-text">{job ? t(`jobs.${job}`) : t('request.title')}</h1>
        <p className="mt-1.5 text-base text-nh-text-secondary">{t('request.note')}</p>
        <textarea id="request-text" aria-label={t('request.what')} value={text} onChange={(event) => change({ text: event.target.value })} rows={4} maxLength={1000}
          dir={text ? 'auto' : dir} placeholder={t('request.example')} className={`mt-3 ${FIELD}`} {...wrong('text')} />
        {errorOf('text')}
      </div>

      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-2 text-lg font-bold text-nh-text">{t('request.photos')}</legend>
        <div className="flex flex-wrap gap-2.5">
          {photos.map((photo, index) => (
            <PhotoPreview key={`${photo.name}${photo.lastModified}${photo.size}`} photo={photo} label={t('request.removePhoto', { n: number(index + 1) })} onRemove={() => change({ photos: photos.filter((one) => one !== photo) })} />
          ))}
          {photos.length < MOST_PHOTOS && (
            <label className="grid h-20 w-20 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-nh-border-elevated text-nh-primary focus-within:outline focus-within:outline-2">
              <Camera size={28} aria-hidden="true" />
              <input type="file" accept={PHOTO_TYPES} multiple aria-label={t('request.addPhoto')} className="sr-only"
                onChange={(event) => { change({ photos: [...photos, ...Array.from(event.target.files ?? [])].slice(0, MOST_PHOTOS) }); event.target.value = '' }} />
            </label>
          )}
        </div>
      </fieldset>

      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-2 text-lg font-bold text-nh-text">{t('request.when')}</legend>
        <div className="flex flex-wrap gap-2">
          {WHEN.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={when === value} onClick={() => change({ when: value })}
              className={`min-h-12 rounded-xl border-0 px-4 text-base font-bold cursor-pointer ${when === value ? 'bg-nh-primary text-white' : 'bg-nh-surface-elevated text-nh-text'}`}>{t(label)}</button>
          ))}
        </div>
        {when === 'specific' && (
          <input id="request-time" type="datetime-local" aria-label={t('request.timeLabel')} value={time} onChange={(event) => change({ time: event.target.value })} className={`mt-3 ${FIELD}`} {...wrong('time')} />
        )}
        {errorOf('time')}
      </fieldset>

      <div>
        <label htmlFor="request-address" className="mb-2 block text-lg font-bold text-nh-text">{t('request.address')}</label>
        <input id="request-address" value={address} onChange={(event) => change({ address: event.target.value })} maxLength={300} autoComplete="street-address"
          dir={address ? 'auto' : dir} placeholder={t('request.addressExample')} className={FIELD} {...wrong('address')} />
        {errorOf('address')}
        <p className="mt-1.5 text-base text-nh-text-secondary">{t('request.addressNote')}</p>
      </div>

      {send.isError && <p role="alert" className="text-base font-bold text-nh-danger">{t(failure)}</p>}
      <button type="submit" disabled={send.isPending} className="min-h-14 w-full rounded-xl border-0 bg-nh-primary px-5 text-lg font-bold text-white cursor-pointer disabled:opacity-60">
        {t(send.isPending ? 'request.sending' : token ? 'request.send' : 'request.signInSend')}
      </button>
    </form>
  )
}
