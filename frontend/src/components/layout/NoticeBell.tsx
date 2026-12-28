import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import api from '../../lib/api.js'
import { useLanguage } from '../../i18n'
import { onNoticesSeen } from '../../lib/noticesSeen.js'

const CHECK_EVERY_MS = 60_000

/** The bell of a signed-in person, with the number of notices they have not opened. */
export function NoticeBell({ onColor }: { onColor?: boolean }) {
  const { pathname } = useLocation()
  const { t, number } = useLanguage()
  const [count, setCount] = useState(0)

  useEffect(() => {
    let active = true
    const check = async () => {
      if (document.hidden) return
      try {
        const { data } = await api.get<{ count: number }>('/notifications/unread-count')
        if (active) setCount(Number(data?.count) || 0)
      } catch { /* The number shown stays until the next check. */ }
    }
    void check()
    const timer = setInterval(check, CHECK_EVERY_MS)
    document.addEventListener('visibilitychange', check)
    const stopListening = onNoticesSeen(check)
    return () => {
      active = false
      clearInterval(timer)
      stopListening()
      document.removeEventListener('visibilitychange', check)
    }
  }, [pathname])

  return (
    <Link to="/app/activity" aria-label={count > 0 ? t('nav.notificationsNew', { count: number(count) }) : t('nav.notifications')}
      className={`relative grid h-11 w-11 place-items-center rounded-full ${onColor ? 'text-white' : 'text-nh-text'}`}>
      <Bell size={22} aria-hidden="true" />
      {count > 0 && (
        <span aria-hidden="true" className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-xs font-bold text-white">
          {count > 9 ? '9+' : count}
        </span>
      )}
    </Link>
  )
}
