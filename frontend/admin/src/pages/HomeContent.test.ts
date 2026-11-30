import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildAlertPayload,
  buildBannerPayload,
  buildNewsPayload,
  convertLocalDateInput,
  isInvalidLocalDateInput,
  isoToLocalInput,
  type AlertFormData,
  type BannerFormData,
  type NewsFormData,
} from './HomeContent'
import { getApiError } from '../lib/api'

// Tests pin process.env.TZ per case; restore a neutral default afterwards so
// date-dependent assertions stay deterministic on any machine.
afterEach(() => {
  vi.unstubAllEnvs()
  vi.stubEnv('TZ', 'UTC')
})

const bannerForm = (overrides: Partial<BannerFormData> = {}): BannerFormData => ({
  title: 'Banner',
  subtitle: '',
  imageUrl: '',
  linkUrl: '',
  isActive: true,
  sortOrder: 0,
  startDate: '',
  endDate: '',
  ...overrides,
})

const newsForm = (overrides: Partial<NewsFormData> = {}): NewsFormData => ({
  title: 'T',
  body: 'B',
  summary: '',
  imageUrl: '',
  category: 'community',
  isActive: true,
  isFeatured: false,
  publishedAt: '',
  scheduledAt: '',
  expiresAt: '',
  ...overrides,
})

const alertForm = (overrides: Partial<AlertFormData> = {}): AlertFormData => ({
  title: 'A',
  description: '',
  severity: 'info',
  location: '',
  latitude: '',
  longitude: '',
  source: '',
  isActive: true,
  expiresAt: '',
  ...overrides,
})

describe('convertLocalDateInput', () => {
  it('blank input → iso null (send null per nullable backend contract)', () => {
    expect(convertLocalDateInput('', 'Publish Date')).toEqual({ ok: true, iso: null })
    expect(convertLocalDateInput('   ', 'Publish Date')).toEqual({ ok: true, iso: null })
  })

  it('datetime-local value → full ISO with Z at transport boundary (UTC)', () => {
    vi.stubEnv('TZ', 'UTC')
    expect(convertLocalDateInput('2026-10-30T12:00', 'Publish Date')).toEqual({
      ok: true,
      iso: '2026-10-30T12:00:00.000Z',
    })
  })

  it('datetime-local value is interpreted as local wall time, not UTC', () => {
    vi.stubEnv('TZ', 'America/New_York')
    expect(convertLocalDateInput('2026-10-30T12:00', 'Publish Date')).toEqual({
      ok: true,
      iso: '2026-10-30T16:00:00.000Z',
    })
  })

  it('invalid input → ok:false with the field label, never NaN ISO', () => {
    expect(convertLocalDateInput('not-a-date', 'Publish Date')).toEqual({
      ok: false,
      message: 'Publish Date is not a valid date',
    })
    expect(isInvalidLocalDateInput('not-a-date')).toBe(true)
    expect(isInvalidLocalDateInput('')).toBe(false)
    expect(isInvalidLocalDateInput('2026-10-30T12:00')).toBe(false)
  })
})

describe('isoToLocalInput edit roundtrip', () => {
  it('persisted ISO → local datetime-local value in UTC', () => {
    vi.stubEnv('TZ', 'UTC')
    expect(isoToLocalInput('2026-03-05T08:30:00.000Z')).toBe('2026-03-05T08:30')
  })

  it('roundtrips the same instant in a non-UTC timezone (not a naive UTC slice)', () => {
    vi.stubEnv('TZ', 'America/New_York')
    expect(isoToLocalInput('2026-03-05T08:30:00.000Z')).toBe('2026-03-05T03:30')
  })

  it('null/undefined/invalid → empty input', () => {
    expect(isoToLocalInput(null)).toBe('')
    expect(isoToLocalInput(undefined)).toBe('')
    expect(isoToLocalInput('garbage')).toBe('')
  })
})

describe('buildNewsPayload exact body', () => {
  it('converts datetime-local to ISO and keeps blank optionals null (UTC)', () => {
    vi.stubEnv('TZ', 'UTC')
    const built = buildNewsPayload(newsForm({ publishedAt: '2026-10-30T12:00' }))
    expect(built.ok).toBe(true)
    if (!built.ok) return
    expect(built.payload).toEqual({
      title: 'T',
      body: 'B',
      summary: null,
      imageUrl: null,
      category: 'community',
      isActive: true,
      isFeatured: false,
      publishedAt: '2026-10-30T12:00:00.000Z',
      scheduledAt: null,
      expiresAt: null,
    })
  })

  it('invalid date aborts with ok:false — handler must not POST', () => {
    const built = buildNewsPayload(newsForm({ publishedAt: 'not-a-date' }))
    expect(built).toEqual({ ok: false, message: 'Publish Date is not a valid date' })
  })
})

describe('buildBannerPayload subtitle + date contract', () => {
  it('create with blank subtitle omits the key (non-nullable create schema)', () => {
    vi.stubEnv('TZ', 'UTC')
    const built = buildBannerPayload(bannerForm({ subtitle: '   ' }), false)
    expect(built.ok).toBe(true)
    if (!built.ok) return
    expect(Object.prototype.hasOwnProperty.call(built.payload, 'subtitle')).toBe(false)
    expect(built.payload).toMatchObject({
      title: 'Banner',
      imageUrl: null,
      linkUrl: null,
      isActive: true,
      sortOrder: 0,
      startDate: null,
      endDate: null,
    })
  })

  it('create with filled subtitle/dates sends trimmed subtitle and ISO dates', () => {
    vi.stubEnv('TZ', 'UTC')
    const built = buildBannerPayload(
      bannerForm({ subtitle: 'Hello', startDate: '2026-10-30T12:00', endDate: '2026-10-31T12:00' }),
      false,
    )
    expect(built.ok).toBe(true)
    if (!built.ok) return
    expect(built.payload.subtitle).toBe('Hello')
    expect(built.payload.startDate).toBe('2026-10-30T12:00:00.000Z')
    expect(built.payload.endDate).toBe('2026-10-31T12:00:00.000Z')
  })

  it('update with blank subtitle sends null so the nullable clear contract is preserved', () => {
    const built = buildBannerPayload(bannerForm(), true)
    expect(built.ok).toBe(true)
    if (!built.ok) return
    expect(built.payload.subtitle).toBeNull()
  })

  it('invalid Start Date aborts before POST', () => {
    expect(buildBannerPayload(bannerForm({ startDate: 'nope' }), false)).toEqual({
      ok: false,
      message: 'Start Date is not a valid date',
    })
  })
})

describe('buildAlertPayload date handling', () => {
  it('converts expiresAt to ISO, keeps numbers optional-null (UTC)', () => {
    vi.stubEnv('TZ', 'UTC')
    const built = buildAlertPayload(alertForm({ latitude: '10.5', expiresAt: '2026-11-01T09:30' }))
    expect(built.ok).toBe(true)
    if (!built.ok) return
    expect(built.payload).toMatchObject({
      severity: 'info',
      latitude: 10.5,
      longitude: null,
      expiresAt: '2026-11-01T09:30:00.000Z',
    })
  })

  it('invalid Expires At aborts with the field label', () => {
    expect(buildAlertPayload(alertForm({ expiresAt: 'not-a-date' }))).toEqual({
      ok: false,
      message: 'Expires At is not a valid date',
    })
  })
})

describe('getApiError preserves server errors', () => {
  it('server response message wins over generic axios message', () => {
    const axiosLikeError = {
      isAxiosError: true,
      response: { data: { message: 'Server said no' } },
      message: 'Request failed with status code 400',
    }
    expect(getApiError(axiosLikeError, 'Fallback')).toBe('Server said no')
  })

  it('prefers data.error when the backend sends an error code', () => {
    const axiosLikeError = {
      isAxiosError: true,
      response: { data: { error: 'VALIDATION_ERROR', message: 'Invalid data' } },
      message: 'Request failed',
    }
    expect(getApiError(axiosLikeError, 'Fallback')).toBe('VALIDATION_ERROR')
  })

  it('falls back to Error.message then the fallback string', () => {
    expect(getApiError(new Error('boom'), 'Fallback')).toBe('boom')
    expect(getApiError('weird', 'Fallback')).toBe('Fallback')
  })
})
