import { useState } from 'react'
import { ChevronRight, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import EventRow from '../../components/home/EventRow'
import SourceNote from '../../components/home/SourceNote'
import { useLanguage, type WordKey } from '../../i18n'
import { useExplore, useMyPosition, type CityEvent, type ExplorePick } from '../../services/homeToday'

const STEP = 20
const CHOICES = [
  { key: 'all', label: 'explore.all', fits: () => true },
  { key: 'free', label: 'today.free', fits: (event: CityEvent) => event.free },
  ...(['family', 'food', 'shows', 'arts', 'sports'] as const).map((kind) => ({ key: kind, label: `explore.${kind}` as const, fits: (event: CityEvent) => event.kind === kind })),
] satisfies { key: string; label: WordKey; fits: (event: CityEvent) => boolean }[]

/** A post of the app itself, never in the name of a person. */
function Pick({ pick }: { pick: ExplorePick }) {
  const { t, number } = useLanguage()
  return (
    <article className="rounded-2xl bg-nh-surface-elevated px-4 pb-3 pt-4">
      <p className="text-sm font-bold text-nh-primary">{t('explore.chosen')}</p>
      <h2 className="mt-0.5 text-2xl font-extrabold leading-tight text-nh-text">{t(`picks.${pick.type}`, { count: number(pick.events.length) })}</h2>
      <ul className="m-0 mt-1 list-none p-0">{pick.events.map((event) => <EventRow key={event.id} event={event} />)}</ul>
      <SourceNote of={pick} />
    </article>
  )
}

/** What is on around a person. Full without a single user; everything in it comes from a source or from the team. */
export default function ExploreNearby() {
  const { t, dir, language, day, dayKey } = useLanguage()
  const { position, failed, locate } = useMyPosition()
  const { data, isLoading, isError, refetch } = useExplore(position)
  const [choice, setChoice] = useState<(typeof CHOICES)[number]>(CHOICES[0])
  const [shown, setShown] = useState(STEP)

  if (isLoading) return <div role="status" aria-label={t('today.loading')} className="m-5 h-60 animate-pulse rounded-2xl bg-nh-surface-elevated" />
  if (!data) {
    return isError ? (
      <p dir={dir} className="p-5 text-base text-nh-text-secondary">
        {t('today.failed')}{' '}
        <button type="button" onClick={() => void refetch()} className="border-0 bg-transparent p-1 font-bold text-nh-primary cursor-pointer">{t('today.tryAgain')}</button>
      </p>
    ) : null
  }

  const events = (data.events?.data ?? []).filter(choice.fits)
  const byDay = new Map<string, CityEvent[]>()
  for (const event of [...events].sort((a, b) => dayKey(new Date(a.start)).localeCompare(dayKey(new Date(b.start))) || a.distanceKm - b.distanceKm).slice(0, shown)) {
    const key = dayKey(new Date(event.start))
    byDay.set(key, [...(byDay.get(key) ?? []), event])
  }

  return (
    <div dir={dir} lang={language} className="space-y-7 px-5 pb-8 pt-5">
      <div>
        <p className="text-base text-nh-text-secondary">{t('explore.note')}</p>
        <p role="status" className="mt-1 text-base text-nh-text-secondary">
          {failed || isError ? t('near.noLocation') : data.fromPerson ? t('near.fromYou') : position ? t('near.tooFar') : t('near.fromCentre')}
        </p>
        {!position && (
          <button type="button" onClick={locate} className="flex min-h-11 items-center gap-1.5 border-0 bg-transparent p-0 text-base font-bold text-nh-primary cursor-pointer">
            <MapPin size={18} aria-hidden="true" />{t('near.useLocation')}
          </button>
        )}
      </div>

      {data.picks.map((pick) => <Pick key={pick.id} pick={pick} />)}

      {data.news.length > 0 && (
        <section aria-labelledby="explore-news">
          <h2 id="explore-news" className="text-sm font-bold text-nh-primary">{t('explore.news')}</h2>
          <ul className="m-0 list-none p-0">
            {data.news.map((article) => (
              <li key={article.id} className="border-b border-nh-border">
                <Link to={`/home/news/${article.id}`} className="flex min-h-[64px] items-center gap-3 py-3 text-nh-text no-underline hover:text-nh-primary">
                  <span className="min-w-0 flex-1">
                    <bdi className="block text-lg font-bold leading-snug">{article.title}</bdi>
                    {article.summary && <bdi className="line-clamp-2 text-base text-nh-text-secondary">{article.summary}</bdi>}
                    <span className="block text-sm text-nh-text-muted">{day(new Date(article.publishedAt))}</span>
                  </span>
                  <ChevronRight size={22} aria-hidden="true" className="shrink-0 text-nh-text-muted rtl:rotate-180" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.events ? (
        <section aria-label={t('today.events')}>
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
            {CHOICES.map((one) => (
              <button key={one.key} type="button" aria-pressed={choice.key === one.key} onClick={() => { setChoice(one); setShown(STEP) }}
                className={`min-h-11 shrink-0 rounded-xl border-0 px-4 text-base font-bold cursor-pointer ${choice.key === one.key ? 'bg-nh-primary text-white' : 'bg-nh-surface-elevated text-nh-text'}`}>{t(one.label)}</button>
            ))}
          </div>
          {[...byDay].map(([key, ofDay]) => (
            <section key={key} aria-labelledby={`day-${key}`} className="mt-6">
              <h2 id={`day-${key}`} className="text-2xl font-extrabold text-nh-text first-letter:uppercase">{day(new Date(ofDay[0]!.start))}</h2>
              <ul className="m-0 list-none p-0">{ofDay.map((event) => <EventRow key={event.id} event={event} timeOnly picture />)}</ul>
            </section>
          ))}
          {events.length === 0 && <p className="mt-6 text-base text-nh-text-secondary">{t('explore.empty')}</p>}
          {events.length > shown && (
            <button type="button" onClick={() => setShown(shown + STEP)} className="mt-3 min-h-12 w-full rounded-xl border-0 bg-nh-surface-elevated text-base font-bold text-nh-primary cursor-pointer">{t('explore.more')}</button>
          )}
          <SourceNote of={data.events} />
        </section>
      ) : <p className="text-base text-nh-text-secondary">{t('explore.noEvents')}</p>}
    </div>
  )
}
