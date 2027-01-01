import { useState } from 'react';
import { useParams, useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLanguage, type WordKey } from '../../i18n/index.js';
import { Say } from '../../components/auth/Say.js';
import api from '../../lib/api.js';
import { NHCard } from '../../components/ui/NHCard.js';
import { NHButton } from '../../components/ui/NHButton.js';
import { BookingTimeChange } from '../../components/orders/BookingTimeChange.js';
import { CancelOrder } from '../../components/orders/CancelOrder.js';
import { OfflinePaymentNotice } from '../../components/orders/OfflinePaymentNotice.js';
import { apiErrorCode } from '../../lib/apiError.js';
import { orderErrorWord } from '../../lib/orderErrorWord.js';
import { cn } from '../../lib/cn.js';
import { refuseMatch, type OrderDetailData } from '../../services/orders.js';
import OrderHero from './OrderHero.js';
import { orderStatusWord } from '../../lib/orderStatus.js';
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

const TABS: { key: TabKey; label: WordKey }[] = [
  { key: 'details', label: 'order.tabDetails' },
  { key: 'contract', label: 'order.tabContract' },
  { key: 'chat', label: 'order.tabChat' },
];

/** Until the work starts; after that nobody can cancel. */
const CANCELLABLE = new Set(['draft', 'submitted', 'matching', 'matched', 'contracted', 'paid']);

const FINISHED = new Set(['completed', 'closed', 'cancelled']);

function cancelledText(by: OrderDetailData['cancelledBy'], isCustomer: boolean): WordKey {
  if (by === 'support') return 'order.offBySupport';
  if (by === 'business') return isCustomer ? 'order.offByBusiness' : 'order.offByYourBusiness';
  if (by === 'customer') return isCustomer ? 'order.offByYou' : 'order.offByCustomer';
  return 'order.off';
}

export default function OrderDetail() {
  const { t, money } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const userId = useAuthStore((state) => state.user?.id);
  const [activeTab, setActiveTab] = useState<TabKey>(() => TABS.find((tab) => tab.key === searchParams.get('tab'))?.key ?? 'details');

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
          {t(is403 ? 'order.denied' : 'order.notFound')}
        </p>
        <p className="text-nh-muted text-base mb-4">
          {t(is403 ? 'order.deniedNote' : 'order.notFoundNote')}
        </p>
        <NHButton variant="secondary" onClick={() => navigate(-1)}>
          {t('order.goBack')}
        </NHButton>
      </NHCard>
    );
  }

  const order = data;
  const isCustomer = order.customerId === userId;
  /** The customer wrote the job in their own words; an admin finds the business. */
  const written = (order.schemaSnapshot as { written?: boolean } | null)?.written === true;
  const paidOnline = order.status === 'paid' || order.payment?.status === 'paid';
  const statusLabel = t(orderStatusWord(order.status, isCustomer ? 'customer' : 'business'));

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-5 pb-8">
      <OrderHero
        order={order}
        status={statusLabel}
        onBack={pathname.startsWith('/app/') ? () => navigate(-1) : undefined}
      />

      {order.status === 'cancelled' && (
        <NHCard className="p-4 space-y-1">
          <p className="text-nh-text font-semibold">{t(cancelledText(order.cancelledBy, isCustomer))}</p>
          {order.cancelReason && <p className="text-base text-nh-muted"><Say text="order.reason" reason={<bdi>{order.cancelReason}</bdi>} /></p>}
        </NHCard>
      )}

      {isCustomer && FINISHED.has(order.status) && (
        <NHCard className="p-4 space-y-2">
          {written && !order.jobId ? (
            <NHButton onClick={() => { useRequestDraft.getState().clear(); useRequestDraft.getState().change({ text: order.description, address: order.address }); navigate('/request'); }}>{t('order.writeAgain')}</NHButton>
          ) : (
            <>
              <p className="text-base text-nh-muted">{t('order.againNote')}</p>
              <NHButton onClick={() => navigate(`/order/new?rebook=${order.id}`)}>{t('order.bookAgain')}</NHButton>
            </>
          )}
        </NHCard>
      )}

      {isCustomer && order.rebookedFrom && (!order.rebookedFrom.asked || order.rebookedFrom.turnedDown) && ['submitted', 'matching', 'matched'].includes(order.status) && (
        <NHCard className="p-4">
          <p className="text-base text-nh-text">
            {t(order.rebookedFrom.turnedDown ? 'order.turnedDown' : 'order.notAsked', { name: order.rebookedFrom.businessName })}
          </p>
        </NHCard>
      )}

      {isCustomer && order.status === 'submitted' && !order.matchedWorkspaceId && (
        <NHCard className="p-4">
          <p role="status" className="text-base text-nh-text">
            {t(written ? 'order.writtenSaved' : order.lastSubmitMatchOutcome === 'capacity_exceeded' ? 'order.savedFull' : 'order.savedNobody')}
          </p>
        </NHCard>
      )}

      {canSelectProvider && (
        <NHCard className="p-4 space-y-3">
          <h2 className="text-nh-text font-semibold">{t('order.offers')}</h2>
          {candidates.isLoading && <p role="status">{t('order.offersLoading')}</p>}
          {candidates.isError && (
            <div role="alert">
              <p>{t('order.offersFailed')}</p>
              <NHButton variant="secondary" onClick={() => void candidates.refetch()}>{t('today.tryAgain')}</NHButton>
            </div>
          )}
          {!candidates.isError && candidates.data?.length === 0 && (
            <p className="text-nh-muted">
              {order.rebookedFrom?.waiting
                ? t('order.waitingFor', { name: order.rebookedFrom.businessName })
                : t('order.noOffers')}
            </p>
          )}
          {!candidates.isError && candidates.data?.map((candidate) => (
            <div key={candidate.attemptId} className="flex flex-wrap items-center justify-between gap-3 border-t border-nh-border pt-3">
              <div>
                <p className="font-semibold">{candidate.providerName} · {candidate.workspaceName}</p>
                <p className="text-base text-nh-muted">
                  {candidate.packageName} · {money(candidate.packageFinalPrice, candidate.packageCurrency)}
                </p>
              </div>
              <NHButton
                disabled={selection.isPending || selection.isSuccess}
                onClick={() => selection.mutate(candidate)}
              >
                {t('order.select', { name: candidate.providerName })}
              </NHButton>
            </div>
          ))}
          {selection.isError && (
            <p role="alert" className="text-base text-nh-danger">
              {t(apiErrorCode(selection.error) === 'CAPACITY_EXCEEDED' ? 'order.selectFull' : orderErrorWord(selection.error, 'order.selectFailed'))}
            </p>
          )}
          {selection.isSuccess && <p role="status">{t('order.selected')} <button onClick={() => void refetch()}>{t('order.refresh')}</button></p>}
        </NHCard>
      )}

      {/* Chosen business, package, price and time */}
      {order.matchedSummary && (
        <NHCard className="p-4 space-y-3">
          {isCustomer && order.status === 'contracted' && <p role="status" className="text-lg font-bold text-nh-text">{t('order.confirmed')}</p>}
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
            <span className="shrink-0">{money(order.matchedSummary.package.finalPrice, order.matchedSummary.package.currency)}</span>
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
              <p className="text-base text-nh-text">{t(order.rebookedFrom?.businessName === order.matchedSummary.workspace.name ? 'order.chosenOne' : 'order.foundOne')}</p>
              {confirmation.isError && (
                <p role="alert" className="text-base text-nh-danger">
                  {t(apiErrorCode(confirmation.error) === 'CAPACITY_EXCEEDED' ? 'order.confirmFull' : orderErrorWord(confirmation.error, 'order.confirmFailed'))}
                </p>
              )}
              {refusal.isError && (
                <p role="alert" className="text-base text-nh-danger">{t(orderErrorWord(refusal.error, 'order.anotherFailed'))}</p>
              )}
              <div className="flex flex-wrap gap-2">
                <NHButton
                  loading={confirmation.isPending}
                  disabled={refusal.isPending}
                  onClick={() => order.matchedPackageId && confirmation.mutate(order.matchedPackageId)}
                >
                  {t('order.confirm')}
                </NHButton>
                <NHButton
                  variant="secondary"
                  loading={refusal.isPending}
                  disabled={confirmation.isPending}
                  onClick={() => order.matchedPackageId && refusal.mutate(order.matchedPackageId)}
                >
                  {t('order.another')}
                </NHButton>
              </div>
            </div>
          )}
          {order.status === 'contracted' && order.customerContract?.currentVersion?.status === 'sent' && (
            <div className="space-y-3">
              <p className="text-base text-nh-text">{t('order.contractFirst')}</p>
              <NHButton size="lg" className="w-full" onClick={() => setActiveTab('contract')}>{t('order.reviewContract')}</NHButton>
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
            {t(tab.label)}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'details' && <OrderDetailsTab order={order} viewer={isCustomer ? 'customer' : 'business'} />}
      {activeTab === 'contract' && <OrderContractTab orderId={order.id} order={order} />}
      {/* The chat is not translated yet. */}
      {activeTab === 'chat' && <div dir="ltr" lang="en"><OrderChatTab orderId={order.id} order={order} /></div>}

      {isCustomer && CANCELLABLE.has(order.status) && <CancelOrder orderId={order.id} onSettled={() => void refetch()} />}
    </div>
  );
}
