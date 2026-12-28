import { useLanguage, type WordKey } from '../../../i18n/index.js';
import { NHCard } from '../../../components/ui/NHCard.js';
import { cn } from '../../../lib/cn.js';
import type { OrderDetailData } from '../../../services/orders.js';

interface Props {
  order: OrderDetailData;
  viewer?: 'customer' | 'business';
}

const URGENCY: Record<string, WordKey> = { standard: 'order.normal', urgent: 'order.urgUrgent', emergency: 'order.urgEmergency' };

export default function OrderDetailsTab({ order, viewer = 'customer' }: Props) {
  const { t, money, bookingTime } = useLanguage();
  const currency = order.matchedSummary?.package.currency;
  // Most orders are paid by agreement: show a payment only when it really happened online.
  const paidOnline = order.status === 'paid' || order.payment?.status === 'paid';

  return (
    <div className="space-y-6">
      {/* Description */}
      <NHCard className="p-4">
        <h3 className="text-base font-semibold text-nh-muted mb-2">{t('order.description')}</h3>
        <p dir="auto" className="text-nh-text text-base whitespace-pre-wrap">{order.description}</p>
        {order.descriptionAiAssisted && (
          <span className="inline-block mt-2 text-xs text-nh-primary/70 italic">
            {t('order.aiHelped')}
          </span>
        )}
      </NHCard>

      {/* Order Info */}
      <NHCard className="p-4 space-y-3">
        <h3 className="text-base font-semibold text-nh-muted mb-2">{t('order.info')}</h3>
        {viewer === 'business' && order.urgency && <InfoRow label={t('order.urgency')} value={URGENCY[order.urgency] ? t(URGENCY[order.urgency]) : order.urgency} />}
        <InfoRow label={t('order.address')} value={order.address} />
        <InfoRow label={t('order.time')} value={bookingTime(order.scheduledAt, order.scheduleFlexibility)} />
        {order.budget != null && (
          <InfoRow label={t('order.budget')} value={money(order.budget / 100, currency)} />
        )}
        {order.budgetMin != null && order.budgetMax != null && (
          <InfoRow
            label={t('order.budgetRange')}
            value={`${money(order.budgetMin / 100, currency)} – ${money(order.budgetMax / 100, currency)}`}
          />
        )}
        {paidOnline && <InfoRow label={t('order.payment')} value={t('order.paidOnline')} />}
        <InfoRow label={t('order.fullNo')} value={order.id} mono />
        {order.assignedStaff && (
          <div className="flex items-center justify-between py-1">
            <span className="text-nh-muted text-base">{t('order.staff')}</span>
            <span className="text-nh-text text-base">
              {order.assignedStaff.displayName
                ?? `${order.assignedStaff.firstName ?? ''} ${order.assignedStaff.lastName ?? ''}`.trim()}
            </span>
          </div>
        )}
      </NHCard>

      {/* Review */}
      {order.customerReview && (
        <NHCard className="p-4">
          <h3 className="text-base font-semibold text-nh-muted mb-2">{t('order.yourReview')}</h3>
          <div className="flex items-center gap-1 mb-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <svg
                key={i}
                className={cn('w-4 h-4', i < order.customerReview!.rating ? 'text-nh-warning' : 'text-nh-border')}
                fill="currentColor"
                viewBox="0 0 20 20"
                aria-hidden="true"
              >
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
            ))}
          </div>
          {order.customerReview.reviewText && (
            <p dir="auto" className="text-base text-nh-text mt-2">{order.customerReview.reviewText}</p>
          )}
        </NHCard>
      )}
    </div>
  );
}

function InfoRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-nh-muted text-base">{label}</span>
      <span className={cn('text-nh-text text-base max-w-[60%] text-end [overflow-wrap:anywhere]', mono && 'font-mono text-xs')}>
        <bdi>{value}</bdi>
      </span>
    </div>
  );
}