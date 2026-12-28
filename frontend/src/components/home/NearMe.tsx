import { useState } from 'react'
import { ChevronRight, Coffee, MapPin, ShoppingBasket, Utensils } from 'lucide-react'
import { useLanguage } from '../../i18n'
import { usePlaces, type PlaceKind, type Position } from '../../services/homeToday'
import SourceNote from './SourceNote'

const KINDS = [
  { key: 'food', label: 'near.food', Icon: Utensils },
  { key: 'coffee', label: 'near.coffee', Icon: Coffee },
  { key: 'groceries', label: 'near.groceries', Icon: ShoppingBasket },
] as const

/** About 100 metres: enough to sort places, and not the front door of the person. */
const rough = (value: number) => Math.round(value * 1000) / 1000

export default function NearMe() {
  const { t, number } = useLanguage()
  const [kind, setKind] = useState<PlaceKind>('food')
  const [position, setPosition] = useState<Position | null>(null)
  const [failed, setFailed] = useState(false)
  const centre = usePlaces(null)
  const near = usePlaces(position)
  const places = near.data ?? centre.data
  if (!places) return null

  const locate = () => {
    setFailed(false)
    if (position) return void near.refetch()
    if (!navigator.geolocation) return setFailed(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setPosition({ lat: rough(coords.latitude), lng: rough(coords.longitude) }),
      () => setFailed(true),
      { timeout: 10_000, maximumAge: 300_000 },
    )
  }

  return (
    <section aria-labelledby="near-me">
      <h2 id="near-me" className="text-2xl font-extrabold text-nh-text">{t('near.title')}</h2>
      <p role="status" className="mt-1 text-base text-nh-text-secondary">
        {failed || near.isError ? t('near.noLocation') : places.fromPerson ? t('near.fromYou') : position && near.data ? t('near.tooFar') : t('near.fromCentre')}
      </p>
      {(!position || near.isError) && (
        <button type="button" onClick={locate} className="flex min-h-11 items-center gap-1.5 border-0 bg-transparent p-0 text-base font-bold text-nh-primary cursor-pointer">
          <MapPin size={18} aria-hidden="true" />{t('near.useLocation')}
        </button>
      )}
      <div className="mt-2 flex gap-2">
        {KINDS.map(({ key, label, Icon }) => (
          <button key={key} type="button" aria-pressed={kind === key} onClick={() => setKind(key)}
            className={`flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-xl border-0 px-1.5 text-base font-bold cursor-pointer ${kind === key ? 'bg-nh-primary text-white' : 'bg-nh-surface-elevated text-nh-text'}`}>
            <Icon size={18} aria-hidden="true" className="shrink-0" />{t(label)}
          </button>
        ))}
      </div>
      <ul className="m-0 mt-2 list-none p-0">
        {places.data[kind].map((place) => (
          <li key={place.id} className="border-b border-nh-border">
            <a href={`https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lng}#map=18/${place.lat}/${place.lng}`} target="_blank" rel="noopener noreferrer"
              className="flex min-h-[64px] items-center gap-3 py-3 text-nh-text no-underline hover:text-nh-primary">
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold leading-snug"><bdi>{place.name}</bdi></span>
                <span className="block text-base text-nh-text-secondary"><bdi>{place.address}</bdi></span>
              </span>
              <span className="shrink-0 text-base text-nh-text-secondary">{t('near.km', { km: number(Math.max(place.distanceKm, 0.1), 1) })}</span>
              <ChevronRight size={22} aria-hidden="true" className="shrink-0 text-nh-text-muted rtl:rotate-180" />
            </a>
          </li>
        ))}
      </ul>
      <SourceNote of={places} day />
    </section>
  )
}
