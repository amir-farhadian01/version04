import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLanguage, type WordKey } from '../../../i18n/index.js';
import { apiErrorCode } from '../../../lib/apiError.js';
import { orderErrorWord } from '../../../lib/orderErrorWord.js';
import { NHCard } from '../../../components/ui/NHCard.js';
import { NHButton } from '../../../components/ui/NHButton.js';
import { cn } from '../../../lib/cn.js';
import { useAuthStore } from '../../../store/authStore.js';
import type { OrderDetailData } from '../../../services/orders.js';
import { fetchContractBundle, approveContract, rejectContract, type ContractBundle, type ContractVersionStatus } from '../../../services/orderContracts.js';

const VERSION_WORDS: Record<ContractVersionStatus, WordKey> = { draft: 'order.stDraft', sent: 'order.ctSent', approved: 'order.ctYes', rejected: 'order.ctNo', superseded: 'order.ctReplaced' };
const EVENT_WORDS: Record<string, WordKey> = {
  provider_sent: 'order.ctSent', customer_approved: 'order.ctYes', customer_rejected: 'order.ctNo', customer_requested_edit: 'order.ctEdit',
  provider_superseded: 'order.ctReplaced', admin_override: 'order.ctSupport', admin_marked_reviewed: 'order.ctSupport', admin_internal_note: 'order.ctSupport',
};
const ROLE_WORDS: Record<string, WordKey> = { customer: 'order.whoCustomer', provider: 'order.whoBusiness', admin: 'order.whoSupport' };
const VSC: Record<string, string> = { draft: 'bg-nh-muted/10 text-nh-muted', sent: 'bg-nh-primary/10 text-nh-primary', approved: 'bg-nh-success/10 text-nh-success', rejected: 'bg-nh-danger/10 text-nh-danger', superseded: 'bg-nh-muted/5 text-nh-muted/60' };

interface Props { orderId: string; order: OrderDetailData; }

export default function OrderContractTab({ orderId, order }: Props) {
  const { t, money, number, fullDate, dateTime } = useLanguage();
  const qc = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  const [note, setNote] = useState('');
  const [showReject, setShowReject] = useState(false);
  const [msg, setMsg] = useState<WordKey | null>(null);

  const { data, isLoading, error } = useQuery<ContractBundle>({
    queryKey: ['order-contract', orderId],
    queryFn: () => fetchContractBundle(orderId),
    enabled: Boolean(orderId),
    retry: false,
  });

  const approve = useMutation({
    mutationFn: (vid: string) => approveContract(orderId, vid),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['order-contract', orderId] }); qc.invalidateQueries({ queryKey: ['order', orderId] }); setMsg('order.ctApproved'); setTimeout(() => setMsg(null), 4000); },
    onError: (e: unknown) => { setMsg(apiErrorCode(e) === 'CAPACITY_EXCEEDED' ? 'order.ctFull' : orderErrorWord(e, 'order.ctFailed')); setTimeout(() => setMsg(null), 4000); },
  });

  const reject = useMutation({
    mutationFn: (vid: string) => rejectContract(orderId, vid, note, false),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['order-contract', orderId] }); qc.invalidateQueries({ queryKey: ['order', orderId] }); setNote(''); setShowReject(false); setMsg('order.ctRejected'); setTimeout(() => setMsg(null), 4000); },
    onError: (e: unknown) => { setMsg(orderErrorWord(e, 'order.ctFailed')); setTimeout(() => setMsg(null), 4000); },
  });

  if (isLoading) return <div className="flex justify-center py-12"><div className="h-6 w-6 animate-spin rounded-full border-2 border-nh-primary border-t-transparent" /></div>;
  if (error || !data) return <NHCard className="p-6 text-center"><p className="text-nh-muted text-sm">{t('order.ctNone')}</p></NHCard>;

  const versions = data.versions ?? [];
  const events = data.events ?? [];
  const latestSent = [...versions].filter((v) => v.status === 'sent').sort((a, b) => b.versionNumber - a.versionNumber)[0];
  // The server sets `currentVersion` when the customer approves; a sent version waits for that.
  const cv = latestSent ?? data.contract?.currentVersion ?? null;
  const isCustomer = userId === order.customerId;

  return (
    <div className="space-y-6">
      {msg && (
        <div className={cn('p-3 rounded-md text-sm', approve.isError || reject.isError ? 'bg-nh-danger/10 text-nh-danger border border-nh-danger/20' : 'bg-nh-success/10 text-nh-success border border-nh-success/20')}>
          {t(msg)}
        </div>
      )}

      {/* Current version */}
      {cv && (
        <NHCard className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-nh-muted">{t('order.ctCurrent', { n: number(cv.versionNumber) })}</h3>
            <span className={cn('px-2 py-0.5 text-xs font-medium rounded-full', VSC[cv.status] ?? '')}>{t(VERSION_WORDS[cv.status])}</span>
          </div>
          <div className="space-y-3">
            <div><p className="text-xs text-nh-muted mb-1">{t('order.ctTitle')}</p><p dir="auto" className="text-sm text-nh-text font-medium">{cv.title}</p></div>
            {cv.amount != null && <div><p className="text-xs text-nh-muted mb-1">{t('order.ctAmount')}</p><p className="text-sm text-nh-text">{money(cv.amount, cv.currency ?? undefined)}</p></div>}
            {cv.scopeSummary && <div><p className="text-xs text-nh-muted mb-1">{t('order.ctScope')}</p><p dir="auto" className="text-sm text-nh-text">{cv.scopeSummary}</p></div>}
            {cv.termsMarkdown && (
              <div><p className="text-xs text-nh-muted mb-1">{t('order.ctTerms')}</p><pre dir="auto" className="text-xs text-nh-text whitespace-pre-wrap font-sans bg-nh-surface-elevated p-3 rounded-md max-h-48 overflow-y-auto">{cv.termsMarkdown}</pre></div>
            )}
            {cv.policiesMarkdown && (
              <div><p className="text-xs text-nh-muted mb-1">{t('order.ctRules')}</p><pre dir="auto" className="text-xs text-nh-text whitespace-pre-wrap font-sans bg-nh-surface-elevated p-3 rounded-md max-h-48 overflow-y-auto">{cv.policiesMarkdown}</pre></div>
            )}
          </div>

          {/* Actions */}
          {isCustomer && latestSent && order.status !== 'cancelled' && (
            <div className="mt-4 flex gap-3">
              <NHButton size="sm" variant="primary" loading={approve.isPending} onClick={() => { reject.reset(); approve.mutate(latestSent.id); }}>{t('order.approve')}</NHButton>
              <NHButton size="sm" variant="ghost" onClick={() => setShowReject(!showReject)}>{t(showReject ? 'order.cancel' : 'order.reject')}</NHButton>
            </div>
          )}
          {showReject && (
            <div className="mt-4 space-y-3">
              <textarea className="w-full rounded-md bg-nh-surface-elevated border border-nh-border text-nh-text text-sm p-3 placeholder-nh-muted resize-none h-20" dir="auto" aria-label={t('order.ctReason')} placeholder={t('order.ctReason')} value={note} onChange={(e) => setNote(e.target.value)} />
              <NHButton size="sm" variant="secondary" loading={reject.isPending} onClick={() => { approve.reset(); if (latestSent) reject.mutate(latestSent.id); }}>{t('order.ctConfirmReject')}</NHButton>
            </div>
          )}
        </NHCard>
      )}

      {/* Version history */}
      {versions.length > 0 && (
        <NHCard className="p-4">
          <h3 className="text-sm font-semibold text-nh-muted mb-4">{t('order.ctHistory')}</h3>
          <div className="space-y-2">
            {versions.sort((a, b) => b.versionNumber - a.versionNumber).map((v) => (
              <div key={v.id} className="flex items-center justify-between p-2 rounded-md bg-nh-surface-elevated">
                <div><p className="text-sm text-nh-text font-medium">{t('order.ctVersion', { n: number(v.versionNumber), title: v.title })}</p><p className="text-xs text-nh-muted">{fullDate(new Date(v.createdAt))}</p></div>
                <span className={cn('px-2 py-0.5 text-xs font-medium rounded-full', VSC[v.status] ?? '')}>{t(VERSION_WORDS[v.status])}</span>
              </div>
            ))}
          </div>
        </NHCard>
      )}

      {versions.length === 0 && (
        <NHCard className="p-6 text-center"><p className="text-nh-muted text-sm">{t('order.ctEmpty')}</p><p className="text-nh-muted text-xs mt-1">{t('order.ctEmptyNote')}</p></NHCard>
      )}

      {events.length > 0 && (
        <NHCard className="p-4">
          <h3 className="text-sm font-semibold text-nh-muted mb-3">{t('order.ctLog')}</h3>
          <div className="space-y-2">
            {events.slice(0, 20).map((evt) => (
              <div key={evt.id} className="flex items-center justify-between py-1">
                <div><p className="text-xs text-nh-text">{EVENT_WORDS[evt.actionType] ? t(EVENT_WORDS[evt.actionType]) : evt.actionType}</p>{evt.note && <p dir="auto" className="text-xs text-nh-muted">{evt.note}</p>}</div>
                <p className="text-xs text-nh-muted">{ROLE_WORDS[evt.actorRole] ? t(ROLE_WORDS[evt.actorRole]) : evt.actorRole} · {dateTime(new Date(evt.createdAt))}</p>
              </div>
            ))}
          </div>
        </NHCard>
      )}
    </div>
  );
}