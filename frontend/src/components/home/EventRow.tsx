import { Clapperboard, Palette, Sparkles, Trophy, Users, Utensils, type LucideIcon } from 'lucide-react'
import { useLanguage } from '../../i18n'
import type { CityEvent, EventKind } from '../../services/homeToday'

export const EVENT_ICONS: Record<EventKind, LucideIcon> = { family: Users, food: Utensils, shows: Clapperboard, arts: Palette, sports: Trophy, other: Sparkles }

/** One event. `timeOnly`: the day is already in the heading. */
export default function EventRow({ event, timeOnly = false, picture = false }: { event: CityEvent; timeOnly?: boolean; picture?: boolean }) {
  const { t, number, day, time, dayTime } = useLanguage()
  const start = new Date(event.start)
  const when = timeOnly ? (event.allDay ? null : time(start)) : event.allDay ? day(start) : dayTime(start)
  const Icon = EVENT_ICONS[event.kind] ?? Sparkles
  const parts = [when, event.free && t('today.free'), t('near.km', { km: number(event.distanceKm) })].filter(Boolean)
  return (
    <li className="flex gap-3 border-b border-nh-border py-3">
      {picture && <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-nh-primary/10 text-nh-primary"><Icon size={24} aria-hidden="true" /></span>}
      <div className="min-w-0 flex-1">
        {/* Titles and places stay in the words of the organizer. */}
        {event.url
          ? <a href={event.url} target="_blank" rel="noopener noreferrer" lang="en" className="block py-2.5 text-lg font-bold leading-snug text-nh-text hover:text-nh-primary"><bdi>{event.title}</bdi></a>
          : <bdi lang="en" className="text-lg font-bold leading-snug text-nh-text">{event.title}</bdi>}
        {/* Each part on its own, or right-to-left text swaps the time and the distance. */}
        <span className="mt-0.5 block text-base text-nh-text-secondary first-letter:uppercase">{parts.map((part, index) => <span key={index}>{index > 0 && ' · '}<bdi>{part}</bdi></span>)}</span>
        <span className="block text-base text-nh-text-secondary"><bdi lang="en">{event.place}</bdi></span>
      </div>
    </li>
  )
}
