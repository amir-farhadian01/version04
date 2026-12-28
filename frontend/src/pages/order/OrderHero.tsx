import { ArrowLeft, Check } from 'lucide-react';
import { useLanguage } from '../../i18n/index.js';
import type { OrderDetailData, OrderStatus } from '../../services/orders.js';

const STEPS = ['order.step1', 'order.stContracted', 'order.step3', 'order.step4'] as const;

/** How many steps are behind the order; an order that stopped has no steps. */
const STEPS_DONE: Partial<Record<OrderStatus, number>> = {
  submitted: 1, matching: 1, matched: 1, contracted: 2, paid: 2, in_progress: 3, completed: 4, closed: 4,
};

/** The blue top of an order: when it happens, what it is and how far it got. */
export default function OrderHero({ order, status, onBack }: { order: OrderDetailData; status: string; onBack?: () => void }) {
  const { t, dir, weekday, time, fullDate, bookingTime } = useLanguage();
  const service = order.serviceCatalog?.name ?? t('booking.order');
  const start = order.scheduledAt ? new Date(order.scheduledAt) : null;
  const done = STEPS_DONE[order.status];

  return (
    <header>
      <div className="-mx-5 bg-nh-primary px-5 pb-7 pt-2 text-white">
        {onBack && (
          <button type="button" onClick={onBack} className="-ms-2 mb-1 flex min-h-11 items-center gap-1.5 border-0 bg-transparent px-2 text-base font-semibold text-white">
            <ArrowLeft size={22} aria-hidden="true" className="rtl:rotate-180" /> {t('order.back')}
          </button>
        )}
        {start && <p className="mb-2 text-lg font-bold">{service}</p>}
        <h1 className="text-[40px] font-extrabold leading-tight">
          {start ? (
            <>
              {weekday(start)}{dir === 'rtl' ? '،' : ','}<br />
              {time(start)}
            </>
          ) : service}
        </h1>
        <p className="mt-3 text-lg font-medium">
          {start ? fullDate(start) : bookingTime(null, order.scheduleFlexibility)}
        </p>
        <p className="mt-4 flex flex-wrap items-center gap-3 text-base">
          <span className="rounded-md bg-nh-ink px-3 py-1.5 font-bold">{status}</span>
          <span>{t('order.no', { id: order.id.slice(-6).toUpperCase() })}</span>
        </p>
      </div>
      {done != null && (
        <ol aria-label={t('order.progress')} className="m-0 mt-6 flex list-none p-0">
          {STEPS.map((step, index) => {
            const isDone = index < done;
            return (
              <li key={step} aria-current={index === done - 1 ? 'step' : undefined} className="relative flex-1 text-center">
                {index > 0 && <span aria-hidden="true" className={`absolute end-1/2 top-3 h-[3px] w-full ${isDone ? 'bg-nh-primary' : 'bg-nh-border'}`} />}
                <span aria-hidden="true" className={`relative z-10 mx-auto mb-1.5 grid h-7 w-7 place-items-center rounded-full text-white ${isDone ? 'bg-nh-primary' : 'bg-nh-border'}`}>
                  {isDone && <Check size={16} strokeWidth={3.2} />}
                </span>
                <span className={`text-sm font-semibold ${isDone ? 'text-nh-text' : 'text-nh-text-secondary'}`}>{t(step)}</span>
              </li>
            );
          })}
        </ol>
      )}
    </header>
  );
}
