import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getMyOrders } from '../../services/orders';
import type { OrderListItem, OrderStatus } from '../../services/orders';
import { bookingTime } from '../../lib/bookingTime';
import { useTabVisibility } from '../../hooks/useVisibilityAwarePolling.js';

// ─── Status Badge Config ─────────────────────────────────────────────────────

const STATUS_COLORS: Record<OrderStatus, { bg: string; text: string }> = {
  draft: { bg: 'bg-nh-surface-elevated', text: 'text-nh-text-muted' },
  submitted: { bg: 'bg-nh-primary/20', text: 'text-nh-primary' },
  matching: { bg: 'bg-nh-warning/20', text: 'text-nh-warning' },
  matched: { bg: 'bg-nh-success/20', text: 'text-nh-success' },
  contracted: { bg: 'bg-nh-purple/20', text: 'text-nh-purple' },
  paid: { bg: 'bg-nh-primary/20', text: 'text-nh-primary' },
  in_progress: { bg: 'bg-cyan-500/20', text: 'text-cyan-300' },
  completed: { bg: 'bg-nh-success/20', text: 'text-nh-success' },
  cancelled: { bg: 'bg-nh-danger/20', text: 'text-nh-danger' },
  closed: { bg: 'bg-nh-surface-elevated', text: 'text-nh-text-muted' },
};

const STATUS_LABELS: Record<OrderStatus, string> = {
  draft: 'Draft',
  submitted: 'Request saved',
  matching: 'Finding a business',
  matched: 'Needs your answer',
  contracted: 'Confirmed',
  paid: 'Paid',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  closed: 'Closed',
};

const TERMINAL_STATUSES: OrderStatus[] = ['completed', 'cancelled', 'closed'];

// ─── Payment Status Badge Config ─────────────────────────────────────────────

const PAYMENT_STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-nh-warning/20 text-nh-warning',
  CAPTURED: 'bg-nh-success/20 text-nh-success',
  REFUNDED: 'bg-nh-danger/20 text-nh-danger',
  FAILED: 'bg-nh-danger/20 text-nh-danger',
};

// ─── Main Component ──────────────────────────────────────────────────────────

export default function CustomerDashboard() {
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isTabVisible = useTabVisibility();

  const fetchOrders = useCallback(async () => {
    try {
      const response = await getMyOrders();
      setOrders(response.items);
      setError(null);
    } catch (err) {
      setError('Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial fetch + visibility-aware polling every 10 seconds
  useEffect(() => {
    fetchOrders();

    if (!isTabVisible) return;

    const interval = setInterval(fetchOrders, 10000);
    return () => clearInterval(interval);
  }, [fetchOrders, isTabVisible]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64" role="status">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-nh-primary" />
        <span className="sr-only">Loading...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-nh-danger mb-4">{error}</p>
        <button
          onClick={fetchOrders}
          className="text-nh-primary hover:underline focus:outline-none"
        >
          Try again
        </button>
      </div>
    );
  }

  const activeOrders = orders.filter((o) => !TERMINAL_STATUSES.includes(o.status));
  const pastOrders = orders.filter((o) => TERMINAL_STATUSES.includes(o.status));

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold text-nh-text mb-6">My Orders</h1>

      {/* Active Orders */}
      {activeOrders.length > 0 && (
        <section className="mb-8">
          <h2 className="text-lg font-semibold text-nh-text-secondary mb-3">
            Active ({activeOrders.length})
          </h2>
          <div className="space-y-3">
            {activeOrders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        </section>
      )}

      {/* Past Orders */}
      {pastOrders.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold text-nh-text-secondary mb-3">
            Past ({pastOrders.length})
          </h2>
          <div className="space-y-2">
            {pastOrders.map((order) => (
              <OrderCard key={order.id} order={order} compact />
            ))}
          </div>
        </section>
      )}

      {/* Empty State */}
      {orders.length === 0 && (
        <div className="text-center py-16">
          <div className="text-6xl mb-4">📋</div>
          <h2 className="text-xl font-semibold text-nh-text mb-2">No orders yet</h2>
          <p className="text-nh-text-secondary mb-6">Browse services and create your first order</p>
          <Link
            to="/explore"
            className="inline-block bg-nh-primary text-white px-6 py-2 rounded-lg hover:bg-nh-primary-hover transition"
          >
            Explore Services
          </Link>
        </div>
      )}
    </div>
  );
}

// ─── Order Card ──────────────────────────────────────────────────────────────

function OrderCard({ order, compact = false }: { order: OrderListItem; compact?: boolean }) {
  const statusColors = STATUS_COLORS[order.status] ?? {
    bg: 'bg-nh-surface-elevated',
    text: 'text-nh-text-muted',
  };
  const statusLabel = STATUS_LABELS[order.status] ?? order.status;

  const isActive = !TERMINAL_STATUSES.includes(order.status);

  return (
    <Link
      to={`/orders/${order.id}`}
      className={`block bg-nh-surface rounded-lg border border-nh-border hover:border-nh-primary-hover transition-all duration-300 ${
        compact ? 'p-3' : 'p-4'
      } ${isActive ? 'animate-slide-in' : ''}`}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <h3
            className={`font-medium text-nh-text truncate ${
              compact ? 'text-sm' : 'text-base'
            }`}
          >
            {order.serviceCatalog?.name || 'Service Order'}
          </h3>
          {order.matchedSummary?.workspace?.name && (
            <p className="text-sm text-nh-text-secondary">
              {order.matchedSummary.workspace.name}
            </p>
          )}
          {compact ? (
            <p className="text-xs text-nh-text-muted mt-1">
              {new Date(order.createdAt).toLocaleDateString('en-US', { dateStyle: 'medium' })}
            </p>
          ) : (
            <p className="text-sm text-nh-text-secondary mt-1">
              {bookingTime(order.scheduledAt, order.scheduleFlexibility)}
              {order.matchedSummary && ` · ${order.matchedSummary.package.currency} ${order.matchedSummary.package.finalPrice.toFixed(2)}`}
            </p>
          )}
          {order.status === 'matched' && (
            <p className="text-sm text-nh-text mt-1">Open it to accept this business or look for another.</p>
          )}
        </div>
        <div className="ml-3 flex flex-col items-end gap-1">
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors.bg} ${statusColors.text}`}
          >
            {statusLabel}
          </span>
        </div>
      </div>

      {/* Payment Info */}
      {!compact && order.payment && (
        <div className="mt-3 pt-3 border-t border-nh-border">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-nh-text-secondary">Payment:</span>
            <span className="font-medium text-nh-text">
              ${(order.payment.amount / 100).toFixed(2)}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                PAYMENT_STATUS_COLORS[order.payment.status] ?? 'bg-nh-surface-elevated text-nh-text-muted'
              }`}
            >
              {order.payment.status}
            </span>
            {order.payment.escrowReleaseAt && (
              <span className="text-xs text-nh-text-muted">
                Escrow release: {new Date(order.payment.escrowReleaseAt).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>
      )}
    </Link>
  );
}