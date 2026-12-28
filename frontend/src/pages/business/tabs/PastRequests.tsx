import { Link } from 'react-router-dom'
import { useLanguage, type WordKey } from '../../../i18n'
import type { CancelledBy } from '../../../services/orders'
import type { BusinessOrder } from '../BusinessMessages'
import { SMALL_BUTTON } from '../panel/PanelPage'
import { Line, RequestCard } from './RequestCard'

const CANCELLED_BY: Record<CancelledBy, WordKey> = {
  business: 'order.offByYourBusiness',
  customer: 'order.offByCustomer',
  support: 'order.offBySupport',
}

/** What is finished, and what was cancelled, by whom and why. */
export default function PastRequests({ orders }: { orders: BusinessOrder[] }) {
  const { t, money, bookingTime } = useLanguage()
  return (
    <ul className="m-0 list-none space-y-4 p-0">
      {orders.map((order) => {
        const cancelled = order.status === 'cancelled'
        return (
          <RequestCard key={order.id} order={order} state={t(!cancelled ? 'order.stCompleted' : order.cancelledBy ? CANCELLED_BY[order.cancelledBy] : 'order.off')}>
            {cancelled && order.cancelReason && <p className="m-0">{t('order.reason', { reason: order.cancelReason })}</p>}
            <dl className="m-0 space-y-1">
              {order.packageName && <Line label={t('req.service')}>{order.packageName}</Line>}
              {order.price != null && <Line label={t('req.price')}>{money(order.price, order.currency)}</Line>}
              {!cancelled && order.staff && <Line label={t('order.staff')}>{order.staff}</Line>}
              <Line label={t('order.time')}>{bookingTime(order.scheduledAt, order.scheduleFlexibility)}</Line>
            </dl>
            <Link to={`/orders/${order.id}`} className={SMALL_BUTTON}>{t('biz.openBooking')}</Link>
          </RequestCard>
        )
      })}
    </ul>
  )
}
