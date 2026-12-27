import { useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import api from '../../lib/api.js';
import { NHCard } from '../../components/ui/NHCard.js';
import { NHButton } from '../../components/ui/NHButton.js';
import { BookingTimeChange } from '../../components/orders/BookingTimeChange.js';
import { CancelOrder } from '../../components/orders/CancelOrder.js';
import { OfflinePaymentNotice } from '../../components/orders/OfflinePaymentNotice.js';
import { apiErrorCode, apiErrorMessage } from '../../lib/apiError.js';
import { bookingTime } from '../../lib/bookingTime.js';
import { cn } from '../../lib/cn.js';
import { refuseMatch, type OrderDetailData } from '../../services/orders.js';
import OrderDetailsTab from './tabs/OrderDetailsTab.js';
import OrderContractTab from './tabs/OrderContractTab.js';
import OrderChatTab from './tabs/OrderChatTab.js';

import { useAuthStore } from '../../store/authStore.js';

type ProviderCandidate = {
  attemptId: string;
  providerName: string;
  workspaceName: string;
  packageName: string;
  packageFinalPrice: number;
  packageCurrency: string;
};

type TabKey = 'details' | 'contract' | 'chat';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'details', label: 'Details' },
  { key: 'contract', label: 'Contract' },
  { key: 'chat', label: 'Chat' },
];

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  matching: 'Matching',
  matched: 'Waiting for customer confirmation',
  contracted: 'Booking confirmed',
  paid: 'Paid',
  in_progress: 'In Progress',
  completed: 'Completed',
  closed: 'Closed',
  cancelled: 'Cancelled',
};

const STATUS_COLORS: Record<string, string> = {
  draft: 'text-nh-muted bg-nh-muted/10',
  submitted: 'text-blue-400 bg-blue-400/10',
  matching: 'text-amber-400 bg-amber-400/10',
  matched: 'text-emerald-400 bg-emerald-400/10',
  contracted: 'text-indigo-400 bg-indigo-400/10',
  paid: 'text-cyan-400 bg-cyan-400/10',
  in_progress: 'text-purple-400 bg-purple-400/10',
  completed: 'text-green-400 bg-green-400/10',
  closed: 'text-nh-text bg-nh-surface',
  cancelled: 'text-red-400 bg-red-400/10',
};

/** Until the work starts; after that nobody can cancel. */
const CANCELLABLE = new Set(['draft', 'submitted', 'matching', 'matched', 'contracted', 'paid']);

const FINISHED = new Set(['completed', 'closed', 'cancelled']);

function cancelledText(by: OrderDetailData['cancelledBy'], isCustomer: boolean): string {
  if (by === 'support') return 'This order was cancelled by support.';
  if (by === 'business') return isCustomer ? 'This order was cancelled by the business.' : 'Your business cancelled this order.';
  if (by === 'customer') return isCustomer ? 'You cancelled this order.' : 'This order was cancelled by the customer.';
  return 'This order was cancelled.';
}

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const userId = useAuthStore((state) => state.user?.id);
  const [activeTab, setActiveTab] = useState<TabKey>(() => (searchParams.get('tab') === 'contract' ? 'contract' : 'details'));

  const { data, isLoading, error, refetch } = useQuery<OrderDetailData>({
    queryKey: ['order', id, userId],
    queryFn: async () => {
      const res = await api.get(`/orders/${id}`);
      return res.data;
    },
    enabled: Boolean(id),
    retry: false,
    staleTime: 15_000,
  });

  const canSelectProvider = Boolean(userId && data?.customerId === userId && data.status === 'matching');
  const candidates = useQuery<ProviderCandidate[]>({
    queryKey: ['order-candidates', id, userId],
    queryFn: async () => {
      const { data } = await api.get<{ candidates: ProviderCandidate[] }>(`/orders/${id}/candidates`);
      return data.candidates;
    },
    enabled: canSelectProvider,
    retry: false,
    refetchInterval: 15_000,
  });
  const selection = useMutation({
    // The price on the screen goes along: a price that changed is shown before the booking is made.
    mutationFn: async ({ attemptId, packageFinalPrice: price, packageCurrency: currency }: ProviderCandidate) => {
      await api.post(`/orders/${id}/select-provider`, { attemptId, price, currency });
    },
    onSettled: () => Promise.all([refetch(), candidates.refetch()]),
  });
  const confirmation = useMutation({
    mutationFn: async (packageId: string) => {
      const { finalPrice: price, currency } = data?.matchedSummary?.package ?? {};
      await api.post(`/orders/${id}/confirm-booking`, { packageId, price, currency });
    },
    onSettled: () => refetch(),
  });
  const refusal = useMutation({
    mutationFn: (packageId: string) => refuseMatch(id!, packageId),
    // The answer to an earlier business does not belong to the next one.
    onMutate: () => confirmation.reset(),
    onSettled: () => refetch(),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-nh-primary border-t-transparent" />
      </div>
    );
  }

  if (error || !data) {
    const errMsg = error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message)
      : 'Order not found';
    const is403 = errMsg.includes('403') || errMsg.includes('Forbidden');
    return (
      <NHCard className="p-6 text-center">
        <p className="text-nh-text font-semibold mb-2">
          {is403 ? 'Access Denied' : 'Order Not Found'}
        </p>
        <p className="text-nh-muted text-sm mb-4">
          {is403
            ? 'You do not have permission to view this order.'
            : 'The order you are looking for does not exist.'}
        </p>
        <NHButton variant="secondary" onClick={() => navigate(-1)}>
          Go Back
        </NHButton>
      </NHCard>
    );
  }

  const order = data;
  const isCustomer = order.customerId === userId;
  const paidOnline = order.status === 'paid' || order.payment?.status === 'paid';
  const statusLabel = STATUS_LABELS[order.status] ?? order.status;
  const statusColor = STATUS_COLORS[order.status] ?? 'text-nh-muted bg-nh-muted/10';

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      {/* Back button */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-nh-muted hover:text-nh-primary text-sm transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Back
      </button>

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-nh-text">
            {order.serviceCatalog?.name ?? 'Your order'}
          </h1>
          <p className="text-nh-muted text-sm mt-1">
            {new Date(order.createdAt).toLocaleDateString('en-US', { dateStyle: 'medium' })} · No. {order.id.slice(-6).toUpperCase()}
          </p>
        </div>
        <span className={cn('px-3 py-1 text-xs font-medium rounded-full', statusColor)}>
          {statusLabel}
        </span>
      </div>

      {order.status === 'cancelled' && (
        <NHCard className="p-4 space-y-1">
          <p className="text-nh-text font-semibold">{cancelledText(order.cancelledBy, isCustomer)}</p>
          {order.cancelReason && <p className="text-sm text-nh-muted">Reason: {order.cancelReason}</p>}
        </NHCard>
      )}

      {isCustomer && FINISHED.has(order.status) && (
        <NHCard className="p-4 space-y-2">
          <p className="text-sm text-nh-muted">Need this again? Start from the same service, answers and address, and choose a new time.</p>
          <NHButton onClick={() => navigate(`/order/new?rebook=${order.id}`)}>Book again</NHButton>
        </NHCard>
      )}

      {isCustomer && order.rebookedFrom?.asked === false && ['submitted', 'matching', 'matched'].includes(order.status) && (
        <NHCard className="p-4">
          <p className="text-sm text-nh-text">
            {order.rebookedFrom.businessName} was not asked for this request; other businesses were searched.
          </p>
        </NHCard>
      )}

      {isCustomer && order.status === 'submitted' && !order.matchedWorkspaceId && (
        <NHCard className="p-4">
          <p role="status" className="text-sm text-nh-text">
            {order.lastSubmitMatchOutcome === 'capacity_exceeded'
              ? 'Your request is saved, but no business has room at this time.'
              : 'Your request is saved, but no business is available for it right now.'}
          </p>
        </NHCard>
      )}

      {canSelectProvider && (
        <NHCard className="p-4 space-y-3">
          <h2 className="text-nh-text font-semibold">Provider offers</h2>
          {candidates.isLoading && <p role="status">Loading offers…</p>}
          {candidates.isError && (
            <div role="alert">
              <p>Could not load offers.</p>
              <NHButton variant="secondary" onClick={() => void candidates.refetch()}>Retry</NHButton>
            </div>
          )}
          {!candidates.isError && candidates.data?.length === 0 && (
            <p className="text-nh-muted">No providers have accepted your request yet.</p>
          )}
          {!candidates.isError && candidates.data?.map((candidate) => (
            <div key={candidate.attemptId} className="flex flex-wrap items-center justify-between gap-3 border-t border-nh-border pt-3">
              <div>
                <p className="font-semibold">{candidate.providerName} · {candidate.workspaceName}</p>
                <p className="text-sm text-nh-muted">
                  {candidate.packageName} · {candidate.packageCurrency} {candidate.packageFinalPrice.toFixed(2)}
                </p>
              </div>
              <NHButton
                disabled={selection.isPending || selection.isSuccess}
                onClick={() => selection.mutate(candidate)}
              >
                Select {candidate.providerName}
              </NHButton>
            </div>
          ))}
          {selection.isError && (
            <p role="alert" className="text-sm text-nh-danger">
              {apiErrorCode(selection.error) === 'CAPACITY_EXCEEDED'
                ? 'This business is full at the time you chose. Your request and the other offers are still open: choose another business.'
                : apiErrorCode(selection.error) === 'PRICE_CHANGED'
                  ? 'This business changed its price in the meantime. Look at the new price and choose again.'
                  : 'Could not select this offer. Check the latest offers and try again.'}
            </p>
          )}
          {selection.isSuccess && <p role="status">Provider selected. <button onClick={() => void refetch()}>Refresh order</button></p>}
        </NHCard>
      )}

      {/* Chosen business, package, price and time */}
      {order.matchedSummary && (
        <NHCard className="p-4 space-y-3">
          {order.status === 'contracted' && (
            <h2 className="text-nh-text font-semibold">Your booking is confirmed</h2>
          )}
          <div className="flex items-center gap-4">
            <div className="h-10 w-10 rounded-full bg-nh-primary/20 flex items-center justify-center text-nh-primary font-bold text-sm shrink-0">
              {order.matchedSummary.provider.displayName?.[0]?.toUpperCase()
                ?? order.matchedSummary.provider.firstName?.[0]?.toUpperCase()
                ?? '?'}
            </div>
            <div>
              <p className="text-nh-text font-semibold">
                {order.matchedSummary.provider.displayName
                  ?? `${order.matchedSummary.provider.firstName ?? ''} ${order.matchedSummary.provider.lastName ?? ''}`.trim()}
              </p>
              <p className="text-nh-muted text-xs">{order.matchedSummary.workspace.name}</p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-nh-text font-semibold">
                {order.matchedSummary.package.currency} {order.matchedSummary.package.finalPrice.toFixed(2)}
              </p>
              <p className="text-nh-muted text-xs">{order.matchedSummary.package.name}</p>
            </div>
          </div>
          <p className="text-sm text-nh-muted">
            Time: <span className="text-nh-text">{bookingTime(order.scheduledAt, order.scheduleFlexibility)}</span>
          </p>
          {order.viewerSide && (order.status === 'contracted' || order.status === 'paid') && (
            <BookingTimeChange
              orderId={order.id}
              side={order.viewerSide}
              scheduledAt={order.scheduledAt}
              scheduleFlexibility={order.scheduleFlexibility}
              proposal={order.timeProposal}
              onChanged={() => void refetch()}
            />
          )}
          {order.status === 'matched' && isCustomer && (
            <div className="space-y-2">
              <p className="text-sm text-nh-text">This business was found for you. The booking is confirmed only after you accept it.</p>
              {confirmation.isError && (
                <p role="alert" className="text-sm text-nh-danger">
                  {apiErrorCode(confirmation.error) === 'CAPACITY_EXCEEDED'
                    ? 'This business is full at the time you chose. Your request is still open: look for another business.'
                    : apiErrorMessage(confirmation.error, 'Could not confirm the booking. Try again.')}
                </p>
              )}
              {refusal.isError && (
                <p role="alert" className="text-sm text-nh-danger">{apiErrorMessage(refusal.error, 'Could not look for another business. Try again.')}</p>
              )}
              <div className="flex flex-wrap gap-2">
                <NHButton
                  loading={confirmation.isPending}
                  disabled={refusal.isPending}
                  onClick={() => order.matchedPackageId && confirmation.mutate(order.matchedPackageId)}
                >
                  Confirm booking
                </NHButton>
                <NHButton
                  variant="secondary"
                  loading={refusal.isPending}
                  disabled={confirmation.isPending}
                  onClick={() => order.matchedPackageId && refusal.mutate(order.matchedPackageId)}
                >
                  Look for another business
                </NHButton>
              </div>
            </div>
          )}
          {order.status === 'contracted' && order.customerContract?.currentVersion?.status === 'sent' && (
            <p className="text-sm text-nh-text">
              The business sent a contract. Work starts after you approve it.{' '}
              <button type="button" className="text-nh-primary underline" onClick={() => setActiveTab('contract')}>
                Review contract
              </button>
            </p>
          )}
        </NHCard>
      )}
      {!paidOnline && order.status !== 'cancelled' && <OfflinePaymentNotice viewer={isCustomer ? 'customer' : 'business'} />}

      {/* Tabs */}
      <div className="flex border-b border-nh-border">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px',
              activeTab === tab.key
                ? 'border-nh-primary text-nh-primary'
                : 'border-transparent text-nh-muted hover:text-nh-text',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'details' && <OrderDetailsTab order={order} />}
      {activeTab === 'contract' && <OrderContractTab orderId={order.id} order={order} />}
      {activeTab === 'chat' && <OrderChatTab orderId={order.id} order={order} />}

      {isCustomer && CANCELLABLE.has(order.status) && <CancelOrder orderId={order.id} onSettled={() => void refetch()} />}
    </div>
  );
}
