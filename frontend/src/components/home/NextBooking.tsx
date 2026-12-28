import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage, type WordKey } from '../../i18n'
import { getMyOrders, type OrderListItem, type OrderStatus } from '../../services/orders'
import { useAuthStore } from '../../store/authStore'

const CONFIRMED: OrderStatus[] = ['contracted', 'paid', 'in_progress']

/** The order that matters now: one that waits for an answer, or else the soonest booking. */
export function nextOrder(orders: OrderListItem[], now = Date.now()): OrderListItem | undefined {
  const waiting = orders.find((order) => order.status === 'matched')
  if (waiting) return waiting
  const time = (order: OrderListItem) => new Date(order.scheduledAt ?? 0).getTime()
  const confirmed = orders.filter((order) => CONFIRMED.includes(order.status))
  const dated = confirmed.filter((order) => order.scheduledAt).sort((a, b) => time(a) - time(b))
  const midnight = new Date(now).setHours(24, 0, 0, 0)
  const next = dated.find((order) => time(order) >= now)
  // Work may start late: a booking from earlier today stays until another one today takes its place.
  const late = dated.filter((order) => time(order) < now && time(order) >= new Date(now).setHours(0, 0, 0, 0)).pop()
  return (
    confirmed.find((order) => order.status === 'in_progress') ??
    (next && time(next) < midnight ? next : late ?? next) ??
    confirmed.find((order) => !order.scheduledAt)
  )
}

const TITLES: Partial<Record<OrderListItem['status'], WordKey>> = { matched: 'booking.answer', in_progress: 'booking.running' }
const FLEXIBLE: Record<string, WordKey> = { asap: 'booking.asap', this_week: 'booking.thisWeek' }

export default function NextBooking() {
  const { t, dayTime } = useLanguage()
  const userId = useAuthStore((state) => state.user?.id)
  const { data } = useQuery({
    queryKey: ['orders', 'next', userId],
    queryFn: async () => (await getMyOrders({ status: ['matched', ...CONFIRMED], pageSize: 100 })).items,
    enabled: Boolean(userId),
    refetchOnMount: 'always',
  })
  const order = nextOrder(data ?? [])
  if (!order) return null

  return (
    <Link to={`/orders/${order.id}`} className="flex items-center gap-3 bg-nh-ink px-5 py-4 text-white no-underline">
      <span className="min-w-0 flex-1">
        <span className="block text-sm">{t(TITLES[order.status] ?? 'booking.next')}</span>
        <span className="mt-0.5 block text-lg font-bold leading-snug">{order.serviceCatalog?.name ?? t('booking.order')}</span>
        <span className="block text-base">{order.scheduledAt ? dayTime(new Date(order.scheduledAt)) : t(FLEXIBLE[order.scheduleFlexibility ?? ''] ?? 'booking.open')}</span>
      </span>
      <ChevronRight size={24} aria-hidden="true" className="shrink-0 rtl:rotate-180" />
    </Link>
  )
}
