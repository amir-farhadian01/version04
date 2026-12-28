import { expect, it } from 'vitest'
import { deviceLanguage, LANGUAGES, neighbourhoodTime, speak, type Language } from '.'
import { en } from './en'

const holes = (words: string) => (words.match(/\{\w+\}/g) ?? []).sort()

it.each(Object.keys(LANGUAGES) as Language[])('%s has every word, with the same places for values', (language) => {
  const { words } = LANGUAGES[language]
  for (const key of Object.keys(en) as (keyof typeof en)[]) {
    expect(words[key].trim(), key).not.toBe('')
    expect(holes(words[key]), key).toEqual(holes(en[key]))
  }
})

it('takes the first language of the device that the app has', () => {
  expect(deviceLanguage(['de-DE', 'fa-IR', 'en'])).toBe('fa')
  expect(deviceLanguage(['zh-CN'])).toBe('zh-Hans')
  expect(deviceLanguage(['zh-TW'])).toBe('zh-Hant')
  expect(deviceLanguage(['zh-Hant-CA'])).toBe('zh-Hant')
  expect(deviceLanguage(['yue'])).toBe('zh-Hant')
  expect(deviceLanguage(['fr-CA'])).toBe('fr')
  expect(deviceLanguage(['constructor'])).toBe('en')
  expect(deviceLanguage([])).toBe('en')
})

it('writes the day of the neighbourhood, in the calendar people use here', () => {
  const now = new Date('2026-12-29T03:00:00Z') // still the 28th in Toronto
  expect(speak('en').day(now, now)).toBe('today')
  expect(speak('fr').day(new Date('2026-12-29T17:00:00Z'), now)).toBe('demain')
  expect(speak('fa').date(now)).toContain('دسامبر')
  expect(speak('fa').number(147, 1)).toBe('۱۴۷٫۰')
})

it('reads a typed time on the clock of the neighbourhood, in winter and summer', () => {
  expect(neighbourhoodTime('2027-01-05T10:00').toISOString()).toBe('2027-01-05T15:00:00.000Z')
  expect(neighbourhoodTime('2027-07-05T00:00').toISOString()).toBe('2027-07-05T04:00:00.000Z')
  expect(neighbourhoodTime('').getTime()).toBeNaN()
})
