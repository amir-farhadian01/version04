import { useState } from 'react'
import {
  AlertTriangle, CalendarDays, Cloud, CloudDrizzle, CloudFog, CloudHail, CloudLightning, CloudMoon, CloudRain, CloudRainWind, CloudSnow, CloudSun, Fuel, Moon, Snowflake, Sun, Wind,
  type LucideIcon,
} from 'lucide-react'
import { useLanguage } from '../../i18n'
import { useActiveAlerts } from '../../services/homeContentApi.js'
import type { ForecastPart, HomeToday, Sky } from '../../services/homeToday'
import SourceNote from './SourceNote'

const SHORT = 3
const ALERT_COLOR = { critical: 'bg-nh-danger/15', warning: 'bg-nh-warning/15', info: 'bg-nh-primary/10' }
const ICONS: Record<Sky, LucideIcon> = {
  sunny: Sun, clear: Moon, mixed: CloudSun, cloudy: Cloud, drizzle: CloudDrizzle, rain: CloudRain, heavyRain: CloudRainWind, storm: CloudLightning, freezingRain: CloudHail,
  rainSnow: CloudSnow, snow: CloudSnow, heavySnow: Snowflake, icePellets: CloudHail, fog: CloudFog, smoke: CloudFog, windy: Wind,
}

function Forecast({ weather }: { weather: NonNullable<HomeToday['weather']> }) {
  const { t, number, day, language } = useLanguage()
  const { data } = weather
  const nameOf = (part: ForecastPart, first: ForecastPart) => {
    const name = day(new Date(`${part.date}T17:00:00Z`))
    if (!part.night) return name
    return part.date === first.date ? t('today.tonight') : t('today.night', { day: name })
  }
  const skyOf = (part: ForecastPart) => {
    if (!part.sky) return ''
    const sky = t(part.sky === 'mixed' && part.night ? 'sky.mixedNight' : `sky.${part.sky}`)
    return part.chance ? t('sky.chance', { sky }) : sky
  }

  return (
    <section aria-label={t('today.weather')}>
      {data.warnings.map((warning) => {
        const words = language === 'fr' ? warning.fr : warning.en
        return (
          <p key={warning.en} dir="ltr" lang={language === 'fr' ? 'fr' : 'en'} className="mb-3 flex gap-2 rounded-xl bg-nh-warning/15 p-3 text-base font-bold text-nh-warning">
            <AlertTriangle size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
            {warning.url ? <a href={warning.url} target="_blank" rel="noopener noreferrer" className="text-nh-warning underline">{words}</a> : words}
          </p>
        )
      })}
      <ul className="m-0 list-none p-0">
        {data.forecast.slice(0, SHORT).map((part) => {
          const Icon = part.sky === 'mixed' && part.night ? CloudMoon : part.sky ? ICONS[part.sky] : Cloud
          return (
            <li key={`${part.date}${part.night}`} className="flex items-center gap-3 border-b border-nh-border py-3">
              <Icon size={24} aria-hidden="true" className="shrink-0 text-nh-primary" />
              <span className="min-w-0 flex-1">
                <span className="block text-base font-bold text-nh-text first-letter:uppercase">{nameOf(part, data.forecast[0])}</span>
                <span className="block text-base text-nh-text-secondary first-letter:uppercase">{skyOf(part)}</span>
              </span>
              {part.tempC != null && <bdi className="text-xl font-extrabold text-nh-text">{number(part.tempC)}°</bdi>}
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-sm text-nh-text-muted">{t('today.measuredAt', { station: data.station })}</p>
      <SourceNote of={weather} />
    </section>
  )
}

function Events({ events }: { events: NonNullable<HomeToday['events']> }) {
  const { t, number, day, dayTime } = useLanguage()
  const [all, setAll] = useState(false)
  return (
    <section aria-labelledby="today-events">
      <h2 id="today-events" className="flex items-center gap-2 text-2xl font-extrabold text-nh-text"><CalendarDays size={24} aria-hidden="true" className="shrink-0 text-nh-primary" />{t('today.events')}</h2>
      <p className="mt-1 text-base text-nh-text-secondary">{t('today.eventsNote')}</p>
      <ul className="m-0 list-none p-0">
        {(all ? events.data : events.data.slice(0, SHORT)).map((event) => {
          const start = new Date(event.start)
          return (
            <li key={event.id} className="border-b border-nh-border py-3">
              {/* Titles and places stay in the words of the organizer. */}
              {event.url
                ? <a href={event.url} target="_blank" rel="noopener noreferrer" lang="en" className="text-lg font-bold leading-snug text-nh-text hover:text-nh-primary"><bdi>{event.title}</bdi></a>
                : <bdi lang="en" className="text-lg font-bold leading-snug text-nh-text">{event.title}</bdi>}
              {/* Each part on its own, or right-to-left text swaps the time and the distance. */}
              <span className="mt-0.5 block text-base text-nh-text-secondary first-letter:uppercase"><bdi>{event.allDay ? day(start) : dayTime(start)}</bdi>{event.free && <> · <bdi>{t('today.free')}</bdi></>} · <bdi>{t('near.km', { km: number(event.distanceKm) })}</bdi></span>
              <span className="block text-base text-nh-text-secondary"><bdi lang="en">{event.place}</bdi></span>
            </li>
          )
        })}
      </ul>
      {events.data.length > SHORT && (
        <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="min-h-11 w-full border-0 bg-transparent py-2 text-start text-base font-bold text-nh-primary cursor-pointer">
          {all ? t('today.showFewer') : t('today.showAll', { count: number(events.data.length) })}
        </button>
      )}
      <SourceNote of={events} />
    </section>
  )
}

export default function TodaySection({ today }: { today: HomeToday }) {
  const { t, number, date, dayTime } = useLanguage()
  const { data: alerts = [] } = useActiveAlerts()
  const { gas } = today

  return (
    <div className="space-y-9">
      {alerts.map((alert) => (
        <section key={alert.id} aria-label={t(`alert.${alert.severity}`)} className={`rounded-xl p-3 text-base text-nh-text ${ALERT_COLOR[alert.severity]}`}>
          <strong className="block">{t(`alert.${alert.severity}`)}</strong>
          <span dir="auto" className="block"><strong>{alert.title}</strong>{alert.description && <> {alert.description}</>}</span>
          <span className="mt-1 block text-sm text-nh-text-secondary">{alert.source && <><bdi>{alert.source}</bdi> · </>}<bdi>{t('today.updated', { time: dayTime(new Date(alert.updatedAt)) })}</bdi></span>
        </section>
      ))}
      {today.weather && <Forecast weather={today.weather} />}
      {gas && (
        <section aria-labelledby="today-gas">
          <h2 id="today-gas" className="flex items-center gap-2 text-2xl font-extrabold text-nh-text"><Fuel size={24} aria-hidden="true" className="shrink-0 text-nh-primary" />{t('today.gas')}</h2>
          <p className="mt-1 text-3xl font-extrabold text-nh-text"><bdi>{number(gas.data.centsPerLitre, 1)}¢</bdi> <span className="text-base font-medium text-nh-text-secondary">{t('today.perLitre')}</span></p>
          <p className="text-base text-nh-text-secondary">{t('today.gasNote', { date: date(new Date(gas.updatedAt)) })}</p>
          <SourceNote of={gas} day />
        </section>
      )}
      {today.events && <Events events={today.events} />}
    </div>
  )
}
