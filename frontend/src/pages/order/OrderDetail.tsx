import { useState } from 'react';
import { useParams, useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import api from '../../lib/api.js';
import { NHCard } from '../../components/ui/NHCard.js';
import { NHButton } from '../../components/ui/NHButton.js';
import { BookingTimeChange } from '../../components/orders/BookingTimeChange.js';
import { CancelOrder } from '../../components/orders/CancelOrder.js';
import { OfflinePaymentNotice } from '../../components/orders/OfflinePaymentNotice.js';
import { apiErrorCode, apiErrorMessage } from '../../lib/apiError.js';
import { cn } from '../../lib/cn.js';
import { refuseMatch, type OrderDetailData } from '../../services/orders.js';
import OrderHero from './OrderHero.js';
import { orderStatusLabel } from '../../lib/orderStatus.js';
import OrderDetailsTab from './tabs/OrderDetailsTab.js';
import OrderContractTab from './tabs/OrderContractTab.js';
import OrderChatTab from './tabs/OrderChatTab.js';

import { useAuthStore } from '../../store/authStore.js';
import { useRequestDraft } from '../../store/requestDraft.js';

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
  const { pathname } = useLocation();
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
        <p className="text-nh-muted text-base mb-4">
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
  /** The customer wrote the job in their own words; an admin finds the business. */
  const written = (order.schemaSnapshot as { written?: boolean } | null)?.written === true;
  const paidOnline = order.status === 'paid' || order.payment?.status === 'paid';
  const statusLabel = orderStatusLabel(order.status, isCustomer ? 'customer' : 'business');

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-5 pb-8">
      <OrderHero
        order={order}
        status={statusLabel}
        onBack={pathname.startsWith('/app/') ? () => navigate(-1) : undefined}
      />

      {order.status === 'cancelled' && (
        <NHCard className="p-4 space-y-1">
          <p className="text-nh-text font-semibold">{cancelledText(order.cancelledBy, isCustomer)}</p>
          {order.cancelReason && <p className="text-base text-nh-muted">Reason: {order.cancelReason}</p>}
        </NHCard>
      )}

      {isCustomer && FINISHED.has(order.status) && (
        <NHCard className="p-4 space-y-2">
          {written && !order.jobId ? (
            <NHButton onClick={() => { useRequestDraft.getState().clear(); useRequestDraft.getState().change({ text: order.description, address: order.address }); navigate('/request'); }}>Write it again</NHButton>
          ) : (
            <>
              <p className="text-base text-nh-muted">Need this again? Start from the same service, answers and address, and choose a new time.</p>
              <NHButton onClick={() => navigate(`/order/new?rebook=${order.id}`)}>Book again</NHButton>
            </>
          )}
        </NHCard>
      )}

      {isCustomer && order.rebookedFrom && (!order.rebookedFrom.asked || order.rebookedFrom.turnedDown) && ['submitted', 'matching', 'matched'].includes(order.status) && (
        <NHCard className="p-4">
          <p className="text-base text-nh-text">
            {order.rebookedFrom.turnedDown
              ? `${order.rebookedFrom.businessName} cannot take this request. We looked for other businesses.`
              : `${order.rebookedFrom.businessName} is not available for this request, so we looked for other businesses.`}
          </p>
        </NHCard>
      )}

      {isCustomer && order.status === 'submitted' && !order.matchedWorkspaceId && (
        <NHCard className="p-4">
          <p role="status" className="text-base text-nh-text">
            {written
              ? 'We have your request and are looking for a business that can do it. You will get a notice.'
              : order.lastSubmitMatchOutcome === 'capacity_exceeded'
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
            <p className="text-nh-muted">
              {order.rebookedFrom?.waiting
                ? `We asked ${order.rebookedFrom.businessName}. You will see the answer here.`
                : 'No providers have accepted your request yet.'}
            </p>
          )}
          {!candidates.isError && candidates.data?.map((candidate) => (
            <div key={candidate.attemptId} className="flex flex-wrap items-center justify-between gap-3 border-t border-nh-border pt-3">
              <div>
                <p className="font-semibold">{candidate.providerName} · {candidate.workspaceName}</p>
                <p className="text-base text-nh-muted">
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
            <p role="alert" className="text-base text-nh-danger">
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
          {isCustomer && order.status === 'contracted' && <p role="status" className="text-lg font-bold text-nh-text">Your booking is confirmed</p>}
          <div className="flex items-center gap-4">
            <div aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-nh-surface-elevated text-lg font-bold text-nh-text">
              {order.matchedSummary.workspace.name[0]?.toUpperCase() ?? '?'}
            </div>
            <div className="min-w-0">
              <p className="text-lg font-bold leading-snug text-nh-text">{order.matchedSummary.workspace.name}</p>
              <p className="text-base text-nh-text-secondary">
                {order.matchedSummary.provider.displayName
                  ?? `${order.matchedSummary.provider.firstName ?? ''} ${order.matchedSummary.provider.lastName ?? ''}`.trim()}
              </p>
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-4 border-t border-nh-border pt-3 text-lg font-bold text-nh-text">
            <span>{order.matchedSummary.package.name}</span>
            <span className="shrink-0">{order.matchedSummary.package.currency} {order.matchedSummary.package.finalPrice.toFixed(2)}</span>
          </div>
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
              <p className="text-base text-nh-text">{order.rebookedFrom?.businessName === order.matchedSummary.workspace.name ? 'This is the business you chose.' : 'This business was found for you.'} The booking is confirmed only after you accept it.</p>
              {confirmation.isError && (
                <p role="alert" className="text-base text-nh-danger">
                  {apiErrorCode(confirmation.error) === 'CAPACITY_EXCEEDED'
                    ? 'This business is full at the time you chose. Your request is still open: look for another business.'
                    : apiErrorMessage(confirmation.error, 'Could not confirm the booking. Try again.')}
                </p>
              )}
              {refusal.isError && (
                <p role="alert" className="text-base text-nh-danger">{apiErrorMessage(refusal.error, 'Could not look for another business. Try again.')}</p>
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
            <div className="space-y-3">
              <p className="text-base text-nh-text">Work starts after you approve the contract.</p>
              <NHButton size="lg" className="w-full" onClick={() => setActiveTab('contract')}>Review contract</NHButton>
            </div>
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
              'flex-1 px-3 py-3.5 text-base font-bold border-b-[3px] -mb-px',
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
      {activeTab === 'details' && <OrderDetailsTab order={order} viewer={isCustomer ? 'customer' : 'business'} />}
      {activeTab === 'contract' && <OrderContractTab orderId={order.id} order={order} />}
      {activeTab === 'chat' && <OrderChatTab orderId={order.id} order={order} />}

      {isCustomer && CANCELLABLE.has(order.status) && <CancelOrder orderId={order.id} onSettled={() => void refetch()} />}
    </div>
  );
}
