import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import { noticesSeen } from '../../lib/noticesSeen.js'

/**
 * Contract of GET /api/notifications: a bare JSON array of the signed-in
 * user's own notifications. Required fields come from the route/model;
 * `link` is optional. The screen renders these fields read-only — it never
 * invents staff, payment amounts, events or timestamps.
 */
export interface NotificationItem {
  id: string
  title: string
  message: string
  type: string
  read: boolean
  link?: string | null
  createdAt: string
  category: string
}

/**
 * Strict validation of the notifications contract. A malformed 200 must
 * surface as an error, never as a fake empty list.
 */
export function parseNotifications(payload: unknown): NotificationItem[] {
  if (!Array.isArray(payload)) {
    throw new TypeError('notifications: expected a JSON array')
  }
  return payload.map((entry) => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      throw new TypeError('notifications: entry is not an object')
    }
    const row = entry as Record<string, unknown>
    const requiredString = (field: string, allowEmpty = false): string => {
      const value = row[field]
      if (typeof value !== 'string' || (!allowEmpty && value.trim() === '')) {
        throw new TypeError(`notifications: ${field} is missing or invalid`)
      }
      return value
    }
    if (typeof row.read !== 'boolean') {
      throw new TypeError('notifications: read is missing or invalid')
    }
    const link = row.link
    if (link !== undefined && link !== null && typeof link !== 'string') {
      throw new TypeError('notifications: link is invalid')
    }
    return {
      id: requiredString('id'),
      title: requiredString('title'),
      message: requiredString('message'),
      type: requiredString('type'),
      read: row.read,
      link: link === undefined ? null : (link as string | null),
      createdAt: requiredString('createdAt'),
      category: requiredString('category', true),
    }
  })
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Renders the actual server timestamp; falls back to the raw value when unparseable. */
export function formatTimestamp(raw: string): string {
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return raw
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()} · ${pad(date.getHours())}:${pad(date.getMinutes())}`
}


/** Map icon name to SVG path */
const ICON_PATHS: Record<string, string> = {
  check_circle: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z',
  handshake: 'M16.48 2.52c-1.95-.97-4.27-.97-6.22 0L2.52 10.26c-.97 1.95-.97 4.27 0 6.22l7.74 7.74c1.95.97 4.27.97 6.22 0l7.74-7.74c.97-1.95.97-4.27 0-6.22l-7.74-7.74zM12 20l-4-4h8l-4 4zm0-16l4 4H8l4-4z',
  payment: 'M20 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z',
  schedule: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
  notifications: 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
}

/** Presentation only — icons/colors are derived from the actual server category. */
const CATEGORY_PRESENTATION: Record<string, { icon: string; colorClass: string }> = {
  payment: { icon: 'payment', colorClass: 'text-nh-success bg-nh-success/15' },
  reminder: { icon: 'schedule', colorClass: 'text-nh-primary bg-nh-primary/15' },
  request: { icon: 'handshake', colorClass: 'text-nh-accent bg-nh-accent/15' },
  security: { icon: 'check_circle', colorClass: 'text-nh-warning bg-nh-warning/15' },
  system: { icon: 'notifications', colorClass: 'text-nh-primary bg-nh-primary/15' },
}
const FALLBACK_PRESENTATION = { icon: 'check_circle', colorClass: 'text-nh-primary bg-nh-primary/15' }

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; sessionExpired: boolean }
  | { status: 'ready'; items: NotificationItem[] }


/** The page a notice opens. Some notices point to pages the web does not have. */
function pageOf(link: string | null | undefined): string | null {
  // The offers of an order are on the page of the order.
  const page = link?.replace(/^(\/orders\/[^/?]+)\/quotes$/, '$1')
  return page && /^\/(orders\/[^/?]+|business\/[^/?]+(\/messages)?)(\?.*)?$/.test(page) ? page : null
}

function Row({ item, children }: { item: NotificationItem; children: ReactNode }) {
  const className = 'bg-nh-surface rounded-xl p-3 mb-[10px] border border-nh-border flex items-start gap-3'
  const page = pageOf(item.link)
  return page
    ? <Link to={page} className={`${className} no-underline hover:border-nh-primary`}>{children}</Link>
    : <div className={className}>{children}</div>
}

/**
 * ActivityScreen — Matches Flutter's activity_screen.dart layout.
 * Header with auto_awesome_motion icon, notification list with colored icons.
 * Loads the signed-in user's actual notifications from GET /api/notifications.
 */
export default function Activity() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    async function load() {
      setState({ status: 'loading' })
      try {
        const response = await api.get('/notifications')
        const items = parseNotifications(response.data)
        if (!active) return
        setState({ status: 'ready', items })
        // Seen now. The list keeps showing which ones were new.
        if (items.some((item) => !item.read)) {
          await api.put('/notifications/read-all').then(noticesSeen, () => undefined)
        }
      } catch (error) {
        if (!active) return
        const status = (error as { response?: { status?: number } }).response?.status
        setState({ status: 'error', sessionExpired: status === 401 })
      }
    }
    load()
    return () => {
      active = false
    }
  }, [attempt])

  return (
    <div className="flex-1 flex flex-col">
      {/* Header */}
      <div className="px-[18px] py-[14px] bg-nh-bg border-b border-nh-border flex items-center gap-[10px]">
        <svg width="20" height="20" viewBox="0 0 24 24" className="fill-nh-primary">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
        </svg>
        <h1 className="font-heading text-2xl font-bold text-nh-text m-0">
          Activity
        </h1>
      </div>

      {/* Notification list */}
      <div className="flex-1 overflow-auto px-[14px] pt-[14px]">
        {state.status === 'loading' && (
          <p role="status" className="px-[4px] py-6 text-base text-nh-text-secondary">
            Loading your activity…
          </p>
        )}

        {state.status === 'error' && (
          <div
            role="alert"
            className="px-[4px] py-6 text-base text-nh-text-secondary flex flex-col items-start gap-3"
          >
            <span>
              {state.sessionExpired
                ? 'Your session has expired. Please sign in again.'
                : 'Could not load your activity. Please try again.'}
            </span>
            {state.sessionExpired ? (
              <Link
                to="/auth/login"
                className="text-base font-semibold text-nh-primary underline underline-offset-2"
              >
                Sign in
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setAttempt((a) => a + 1)}
                className="text-base font-semibold text-nh-primary underline underline-offset-2"
              >
                Retry
              </button>
            )}
          </div>
        )}

        {state.status === 'ready' && state.items.length === 0 && (
          <p className="px-[4px] py-6 text-base text-nh-text-secondary">
            No notifications yet.
          </p>
        )}

        {state.status === 'ready' &&
          state.items.map((item) => {
            const presentation = CATEGORY_PRESENTATION[item.category] ?? FALLBACK_PRESENTATION
            return (
              <Row key={item.id} item={item}>
                <div
                  className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${presentation.colorClass}`}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                    <path d={ICON_PATHS[presentation.icon] || ICON_PATHS.check_circle} />
                  </svg>
                </div>
                <div className="flex-1">
                  <div className="text-base font-semibold text-nh-text leading-snug">
                    {item.title}
                    {!item.read && <span className="ml-2 rounded-full bg-nh-primary px-2 py-0.5 text-xs font-bold text-white">New</span>}
                  </div>
                  <div className="text-sm text-nh-text-secondary mt-0.5">
                    {item.message}
                  </div>
                  <div className="text-sm text-nh-text-muted mt-1">
                    {formatTimestamp(item.createdAt)}
                  </div>
                  {item.category !== '' && (
                    <div className="mt-1.5">
                      <span className="text-xs font-medium text-nh-text-secondary bg-nh-surface-elevated rounded-full px-2 py-0.5">
                        {item.category.charAt(0).toUpperCase() + item.category.slice(1)}
                      </span>
                    </div>
                  )}
                </div>
              </Row>
            )
          })}
        {/* Bottom spacing for floating nav */}
        <div className="h-4" />
      </div>

    </div>
  )
}
