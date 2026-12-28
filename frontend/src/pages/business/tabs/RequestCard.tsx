import type { ReactNode } from 'react'
import { useLanguage } from '../../../i18n'
import type { BusinessOrder } from '../BusinessMessages'

/** One line of a card: what it is, and the words of the order. */
export function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-x-2">
      <dt className="text-nh-text-secondary">{label}</dt>
      <dd className="m-0 min-w-0 break-words font-bold"><bdi>{children}</bdi></dd>
    </div>
  )
}

/** Who asks, for what, and how it stands. */
export function RequestCard({ order, state, opened, children }: { order: BusinessOrder; state: ReactNode; opened?: boolean; children: ReactNode }) {
  const { t } = useLanguage()
  const customer = order.customer ?? t('order.whoCustomer')
  return (
    <li aria-current={opened || undefined} className={`space-y-3 rounded-2xl border p-4 text-lg text-nh-text ${opened ? 'border-2 border-nh-primary' : 'border-nh-border'}`}>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-nh-surface-elevated text-xl font-bold">
          {order.avatarUrl ? <img src={order.avatarUrl} alt="" className="h-full w-full object-cover" /> : [...customer][0]?.toUpperCase()}
        </span>
        <div className="min-w-0">
          <h2 className="m-0 text-xl font-bold"><bdi>{customer}</bdi></h2>
          <p className="m-0 text-base text-nh-text-secondary"><bdi>{order.service}</bdi></p>
        </div>
      </div>
      <p className="m-0 font-bold text-nh-primary">{state}</p>
      {children}
    </li>
  )
}
