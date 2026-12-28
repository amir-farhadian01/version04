import { useMemo } from 'react'
import { useUiStore } from '../store/uiStore.js'
import { en, type Words } from './en'
import { fa } from './fa'
import { fr } from './fr'
import { hi } from './hi'
import { ur } from './ur'
import { zhHans } from './zhHans'
import { zhHant } from './zhHant'

export type WordKey = keyof Words
export type Language = 'en' | 'fr' | 'zh-Hans' | 'zh-Hant' | 'hi' | 'ur' | 'fa'

/**
 * `locale` writes dates and numbers. Persian keeps its digits, but with the calendar that people here
 * use for appointments.
 */
export const LANGUAGES: Record<Language, { name: string; locale: string; dir: 'ltr' | 'rtl'; words: Words }> = {
  en: { name: 'English', locale: 'en-CA', dir: 'ltr', words: en },
  fr: { name: 'Français', locale: 'fr-CA', dir: 'ltr', words: fr },
  'zh-Hans': { name: '简体中文', locale: 'zh-Hans-CA', dir: 'ltr', words: zhHans },
  'zh-Hant': { name: '繁體中文', locale: 'zh-Hant-HK', dir: 'ltr', words: zhHant },
  hi: { name: 'हिन्दी', locale: 'hi-IN', dir: 'ltr', words: hi },
  ur: { name: 'اردو', locale: 'ur-PK-u-ca-gregory', dir: 'rtl', words: ur },
  fa: { name: 'فارسی', locale: 'fa-IR-u-ca-gregory', dir: 'rtl', words: fa },
}

const isLanguage = (value: string): value is Language => Object.keys(LANGUAGES).includes(value)

/** The first language of the device that the app has. */
export function deviceLanguage(wanted: readonly string[] = navigator.languages ?? []): Language {
  for (const tag of wanted) {
    const [base, ...rest] = tag.toLowerCase().split('-')
    if (base === 'zh' || base === 'yue') return rest.some((part) => ['hant', 'tw', 'hk', 'mo'].includes(part)) || (base === 'yue' && !rest.includes('hans')) ? 'zh-Hant' : 'zh-Hans'
    if (isLanguage(base)) return base
  }
  return 'en'
}

const ZONE = 'America/Toronto'
const dayKey = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: ZONE })

/** How far the clock of the neighbourhood is from UTC at a moment. */
const zoneOffset = (ms: number) => Date.parse(`${new Date(ms).toLocaleString('sv-SE', { timeZone: ZONE }).replace(' ', 'T')}Z`) - Math.floor(ms / 1000) * 1000

/** The moment of a time typed as `2027-01-05T10:00`, on the clock of the neighbourhood wherever the phone is. */
export function neighbourhoodTime(typed: string): Date {
  const asUtc = Date.parse(`${typed}Z`)
  return Number.isNaN(asUtc) ? new Date(NaN) : new Date(asUtc - zoneOffset(asUtc - zoneOffset(asUtc)))
}

/** A moment as a time field wants it, on the clock of the neighbourhood: the other way round from `neighbourhoodTime`. */
export const typedTime = (date: Date): string => date.toLocaleString('sv-SE', { timeZone: ZONE }).replace(' ', 'T').slice(0, 16)

/** Words, numbers and times of one language. Times are those of the neighbourhood, wherever the phone is. */
export function speak(language: Language) {
  const { locale, dir, words } = LANGUAGES[language]
  const day = (date: Date, now = new Date()): string => {
    const away = Math.round((Date.parse(dayKey(date)) - Date.parse(dayKey(now))) / 86_400_000)
    if (away === 0 || away === 1) return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(away, 'day')
    return date.toLocaleDateString(locale, { timeZone: ZONE, weekday: 'long', month: 'short', day: 'numeric' })
  }
  const time = (date: Date) => date.toLocaleTimeString(locale, { timeZone: ZONE, hour: 'numeric', minute: '2-digit' })
  const comma = dir === 'rtl' ? '، ' : language.startsWith('zh') ? '，' : ', '
  const dateTime = (date: Date) => date.toLocaleString(locale, { timeZone: ZONE, dateStyle: 'medium', timeStyle: 'short' })
  return {
    language,
    dir,
    comma,
    t: (key: WordKey, values: Record<string, string | number> = {}) => words[key].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? '')),
    number: (value: number, digits = 0) => value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }),
    /** Canadian dollars are only `$`; another currency says which one it is. */
    money: (amount: number, currency = 'CAD') => amount.toLocaleString(locale, { style: 'currency', currency, currencyDisplay: currency === 'CAD' ? 'narrowSymbol' : 'symbol' }),
    day,
    time,
    /** The same text for every moment of one day. */
    dayKey,
    date: (date: Date) => date.toLocaleDateString(locale, { timeZone: ZONE, month: 'long', day: 'numeric' }),
    fullDate: (date: Date) => date.toLocaleDateString(locale, { timeZone: ZONE, year: 'numeric', month: 'long', day: 'numeric' }),
    weekday: (date: Date) => date.toLocaleDateString(locale, { timeZone: ZONE, weekday: 'long' }),
    dateTime,
    /** The agreed time of a booking, or how flexible the customer is when no time is set. */
    bookingTime: (scheduledAt: string | null | undefined, flexibility?: string | null) =>
      scheduledAt ? dateTime(new Date(scheduledAt)) : words[flexibility === 'asap' ? 'booking.asap' : flexibility === 'this_week' ? 'booking.thisWeek' : 'booking.open'],
    dayTime: (date: Date, now = new Date()) => `${day(date, now)}${comma}${time(date)}`,
  }
}

export function useLanguage() {
  const chosen = useUiStore((state) => state.language)
  const language = chosen && isLanguage(chosen) ? chosen : deviceLanguage()
  return useMemo(() => speak(language), [language])
}
