import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage, type WordKey } from '../../i18n';
import { getMyOrders } from '../../services/orders';
import type { OrderListItem, OrderStatus } from '../../services/orders';
import { ACTIVE_STATUSES, PAST_STATUSES, orderStatusWord } from '../../lib/orderStatus';
import { useTabVisibility } from '../../hooks/useVisibilityAwarePolling.js';

// ─── Status Badge Config ─────────────────────────────────────────────────────

const STATUS_COLORS: Record<OrderStatus, { bg: string; text: string }> = {
  draft: { bg: 'bg-nh-surface-elevated', text: 'text-nh-text-muted' },
  submitted: { bg: 'bg-nh-primary/20', text: 'text-nh-primary' },
  matching: { bg: 'bg-nh-warning/20', text: 'text-nh-warning' },
  matched: { bg: 'bg-nh-success/20', text: 'text-nh-success' },
  contracted: { bg: 'bg-nh-primary/15', text: 'text-nh-primary' },
  paid: { bg: 'bg-nh-primary/20', text: 'text-nh-primary' },
  in_progress: { bg: 'bg-nh-primary/20', text: 'text-nh-primary' },
  completed: { bg: 'bg-nh-success/20', text: 'text-nh-success' },
  cancelled: { bg: 'bg-nh-surface-elevated', text: 'text-nh-text-secondary' },
  closed: { bg: 'bg-nh-surface-elevated', text: 'text-nh-text-muted' },
  disputed: { bg: 'bg-nh-warning/20', text: 'text-nh-warning' },
  expired: { bg: 'bg-nh-surface-elevated', text: 'text-nh-text-muted' },
};

// ─── Payment Status Badge Config ─────────────────────────────────────────────

const PAYMENT_STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-nh-warning/20 text-nh-warning',
  CAPTURED: 'bg-nh-success/20 text-nh-success',
  REFUNDED: 'bg-nh-danger/20 text-nh-danger',
  FAILED: 'bg-nh-danger/20 text-nh-danger',
};

const PAYMENT_WORDS: Record<string, WordKey> = { PENDING: 'order.payPending', CAPTURED: 'order.payCaptured', REFUNDED: 'order.payRefunded', FAILED: 'order.payFailed' };

// ─── Main Component ──────────────────────────────────────────────────────────

export default function CustomerDashboard() {
  const { t, number } = useLanguage();
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const isTabVisible = useTabVisibility();

  // Asked for apart, so that many past orders never push an active one off the page.
  const fetchOrders = useCallback(async () => {
    try {
      const [active, past] = await Promise.all([
        getMyOrders({ status: ACTIVE_STATUSES, pageSize: 100 }),
        getMyOrders({ status: PAST_STATUSES, pageSize: 50 }),
      ]);
      setOrders([...new Map([...active.items, ...past.items].map((order) => [order.id, order])).values()]);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial fetch + visibility-aware polling every 20 seconds
  useEffect(() => {
    fetchOrders();

    if (!isTabVisible) return;

    const interval = setInterval(fetchOrders, 20000);
    return () => clearInterval(interval);
  }, [fetchOrders, isTabVisible]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64" role="status">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-nh-primary" />
        <span className="sr-only">{t('order.loading')}</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-nh-danger mb-4">{t('order.listFailed')}</p>
        <button
          onClick={fetchOrders}
          className="text-nh-primary hover:underline focus:outline-none"
        >
          {t('today.tryAgain')}
        </button>
      </div>
    );
  }

  const activeOrders = orders.filter((o) => !PAST_STATUSES.includes(o.status));
  const pastOrders = orders.filter((o) => PAST_STATUSES.includes(o.status));

  return (
    <div className="mx-auto max-w-4xl px-5 py-6">
      <h1 className="mb-6 text-[36px] font-extrabold leading-tight text-nh-text">{t('order.mine')}</h1>

      {/* Active Orders */}
      {activeOrders.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-1 text-xl font-bold text-nh-text">
            {t('order.active', { n: number(activeOrders.length) })}
          </h2>
          <div>
            {activeOrders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        </section>
      )}

      {/* Past Orders */}
      {pastOrders.length > 0 && (
        <section>
          <h2 className="mb-1 text-xl font-bold text-nh-text">
            {t('order.past')}
          </h2>
          <div>
            {pastOrders.map((order) => (
              <OrderCard key={order.id} order={order} compact />
            ))}
          </div>
        </section>
      )}

      {/* Empty State */}
      {orders.length === 0 && (
        <div className="text-center py-16">
          <h2 className="mb-2 text-xl font-bold text-nh-text">{t('order.none')}</h2>
          <p className="text-nh-text-secondary mb-6">{t('order.noneNote')}</p>
          <Link
            to="/"
            className="inline-block bg-nh-primary text-white rounded-nh-btn px-6 py-3.5 text-base font-bold no-underline hover:bg-nh-primary-hover"
          >
            {t('order.seeServices')}
          </Link>
        </div>
      )}
    </div>
  );
}

// ─── Order Card ──────────────────────────────────────────────────────────────

function OrderCard({ order, compact = false }: { order: OrderListItem; compact?: boolean }) {
  const { t, money, bookingTime, fullDate } = useLanguage();
  const statusColors = STATUS_COLORS[order.status] ?? {
    bg: 'bg-nh-surface-elevated',
    text: 'text-nh-text-muted',
  };
  const statusLabel = t(orderStatusWord(order.status));

  return (
    <Link
      to={`/orders/${order.id}`}
      className="block border-b border-nh-border py-4 no-underline"
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <h3
            className={`font-bold leading-snug text-nh-text ${compact ? 'text-base' : 'text-xl'}`}
          >
            {order.serviceCatalog?.name || t('order.service')}
          </h3>
          {order.matchedSummary?.workspace?.name && (
            <p className="mt-1 text-base text-nh-text-secondary">
              {order.matchedSummary.workspace.name}
            </p>
          )}
          {compact ? (
            <p className="mt-0.5 text-sm text-nh-text-secondary">
              {fullDate(new Date(order.createdAt))}
            </p>
          ) : (
            <p className="text-base text-nh-text-secondary">
              {bookingTime(order.scheduledAt, order.scheduleFlexibility)}
              {order.matchedSummary && <span className="block">{money(order.matchedSummary.package.finalPrice, order.matchedSummary.package.currency)}</span>}
            </p>
          )}
          {order.status === 'matched' && (
            <p className="text-sm text-nh-text mt-1">{t('order.openIt')}</p>
          )}
        </div>
        <div className="ms-3 flex flex-col items-end gap-1">
          <span
            className={`rounded-md px-2.5 py-1 text-sm font-bold ${statusColors.bg} ${statusColors.text}`}
          >
            {statusLabel}
          </span>
        </div>
      </div>

      {/* Payment Info */}
      {!compact && order.payment && (
        <div className="mt-3 pt-3 border-t border-nh-border">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-nh-text-secondary">{t('order.payment')}</span>
            <span className="font-medium text-nh-text">
              {money(order.payment.amount / 100)}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                PAYMENT_STATUS_COLORS[order.payment.status] ?? 'bg-nh-surface-elevated text-nh-text-muted'
              }`}
            >
              {PAYMENT_WORDS[order.payment.status] ? t(PAYMENT_WORDS[order.payment.status]) : order.payment.status}
            </span>
            {order.payment.escrowReleaseAt && (
              <span className="text-xs text-nh-text-muted">
                {t('order.escrow', { date: fullDate(new Date(order.payment.escrowReleaseAt)) })}
              </span>
            )}
          </div>
        </div>
      )}
    </Link>
  );
}