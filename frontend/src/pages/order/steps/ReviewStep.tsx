import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage, type WordKey } from '../../../i18n/index.js';
import api from '../../../lib/api.js';
import { NHCard } from '../../../components/ui/NHCard.js';
import { NHButton } from '../../../components/ui/NHButton.js';
import { NHBadge } from '../../../components/ui/NHBadge.js';
import type { OrderDraft } from '../../../services/orderDraft.js';
import { applyPhotoFieldMapping, clearDraft, extractAnswers, extractPhotos, parseBudgetDollars, resolvePhotoFieldId, saveDraftToApi } from '../../../services/orderDraft.js';
import { orderErrorWord } from '../../../lib/orderErrorWord.js';
import { useAuthStore } from '../../../store/authStore.js';

interface ReviewStepProps {
  draft: OrderDraft;
  onUpdate: (patch: Partial<OrderDraft>) => void;
  onBack: () => void;
}

export default function ReviewStep({ draft, onUpdate, onBack }: ReviewStepProps) {
  const navigate = useNavigate();
  const { t, number, bookingTime } = useLanguage();
  const [budgetDollars, setBudgetDollars] = useState(
    draft.budgetCents ? (draft.budgetCents / 100).toString() : '',
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<WordKey | null>(null);
  const [success, setSuccess] = useState(false);
  const token = useAuthStore((s) => s.token);

  const budgetCents = parseBudgetDollars(budgetDollars);

  const handleSubmit = async () => {
    if (!token) {
      window.location.href = `/auth/login?returnTo=/order/new`;
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      // 1. Persist/update the server-side draft (creates one on first call).
      const draftWithBudget: OrderDraft = {
        ...draft,
        ...(budgetCents !== undefined ? { budgetCents } : {}),
        updatedAt: new Date().toISOString(),
      };
      const draftId = await saveDraftToApi(draftWithBudget);
      if (!draftId) {
        setError('order.sendFailed');
        setSubmitting(false);
        return;
      }
      if (draft.rebooking) onUpdate({ orderId: draftId });

      // 2. Submit the draft — backend merges this body over the stored draft.
      // Photos must map onto the effective questionnaire's photo fields:
      // - 1 photo field  → fieldId may be omitted (backend assigns it)
      // - ≥2 photo fields → explicit fieldId required on every photo
      // - 0 photo fields (or unusable schema) → photos are not submittable
      let photos = extractPhotos(draft);
      const submitCatalogId = draft.serviceCatalogId ?? draft.serviceId;
      if (submitCatalogId) {
        try {
          const schemaRes = await api.get<{ schema?: { fields?: { id?: string; type?: string }[] } | null }>(
            `/service-catalog/${submitCatalogId}/schema`,
          );
          const earlier = new Map(draft.rebooking?.photos.map((photo) => [photo.url, photo]));
          photos = applyPhotoFieldMapping(photos, resolvePhotoFieldId(schemaRes.data?.schema?.fields))
            .map((photo) => ({ ...photo, ...earlier.get(photo.url) }));
        } catch {
          // Unusable questionnaire (e.g. server-side fallback) has no photo
          // fields — drop photos rather than failing the whole submit.
          photos = [];
        }
      }

      const submitPayload: Record<string, unknown> = {
        description: draft.description,
        address: draft.address,
        scheduledAt: draft.scheduledDate,
        scheduleFlexibility: 'specific',
        photos,
        answers: extractAnswers(draft),
        urgency: draft.urgency === 'high' ? 'urgent' : 'standard',
      };
      if (budgetCents && budgetCents > 0) submitPayload.budget = budgetCents;
      if (!draft.rebooking) submitPayload.packageId = draft.packageId ?? null;
      // The place on the map belongs to the earlier address.
      if (draft.rebooking && draft.address !== draft.rebooking.address) {
        Object.assign(submitPayload, { locationLat: null, locationLng: null });
      }

      let submitted: unknown = null;
      try {
        const res = await api.post(`/orders/draft/${draftId}/submit`, submitPayload);
        submitted = res.data;
      } catch (submitErr: unknown) {
        // 409 "Already submitted" is an idempotent success — reuse the stored order.
        const status = (submitErr as { response?: { status?: number } })?.response?.status;
        const data = (submitErr as { response?: { data?: { order?: unknown } } })?.response?.data;
        if (status === 409 && data?.order) {
          submitted = data.order;
        } else {
          if (status === 404 && draft.rebooking) onUpdate({ orderId: undefined });
          throw submitErr;
        }
      }

      if (submitted) {
        if (!draft.rebooking) clearDraft();
        setSuccess(true);
        setTimeout(() => {
          navigate(`/app/orders/${draftId}`);
        }, 1500);
      } else {
        setError('order.sendFailed');
      }
    } catch (err: unknown) {
      // Without a code, a 400 says that an answer, a photo or the time is not right.
      const status = (err as { response?: { status?: number } })?.response?.status;
      setError(orderErrorWord(err, status === 400 ? 'order.badAnswers' : 'order.sendFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="mb-1 text-2xl font-extrabold text-nh-text">{t('order.rTitle')}</h2>
        <p className="text-base text-nh-text-secondary">
          {t('order.rNote')}
        </p>
      </div>

      {/* Summary Card */}
      <NHCard>
        <div className="p-4 space-y-3">
          <h3 className="text-base font-semibold text-nh-text mb-2">
            {t('order.rSummary')}
          </h3>

          {/* Category */}
          <div className="flex justify-between items-center gap-4">
            <span className="text-sm text-nh-text-muted">{t('order.wCategory')}</span>
            <span className="text-base text-nh-text">
              {draft.categoryName ?? draft.categoryId ?? t('order.notSet')}
            </span>
          </div>

          {/* Description */}
          <div>
            <span className="text-sm text-nh-text-muted">{t('order.description')}</span>
            <p dir="auto" className="text-base text-nh-text mt-1 line-clamp-3">
              {draft.description || t('order.notSet')}
            </p>
          </div>

          {/* Photos */}
          {draft.photoUrls && draft.photoUrls.length > 0 && (
            <div>
              <span className="text-sm text-nh-text-muted">{t('order.photos')}</span>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {draft.photoUrls.map((url, i) => (
                  <img
                    key={i}
                    src={url}
                    alt={t('order.photo', { n: number(i + 1) })}
                    className="w-14 h-14 rounded-lg object-cover border border-nh-border"
                  />
                ))}
              </div>
            </div>
          )}

          {/* Address */}
          <div className="flex justify-between items-center gap-4">
            <span className="text-sm text-nh-text-muted">{t('order.address')}</span>
            <bdi className="text-base text-nh-text">{draft.address || t('order.notSet')}</bdi>
          </div>

          {/* Date */}
          <div className="flex justify-between items-center gap-4">
            <span className="text-sm text-nh-text-muted">{t('order.time')}</span>
            <span className="text-base text-nh-text">{draft.scheduledDate ? bookingTime(draft.scheduledDate) : t('order.notSet')}</span>
          </div>

          {/* Urgency */}
          <div className="flex justify-between items-center gap-4">
            <span className="text-sm text-nh-text-muted">{t('order.urgency')}</span>
            {draft.urgency === 'high' ? (
              <NHBadge variant="featured" label={t('order.high')} />
            ) : (
              <span className="text-base text-nh-text">{t('order.normal')}</span>
            )}
          </div>
        </div>
      </NHCard>

      {/* Budget */}
      <div>
        <label htmlFor="order-budget" className="block text-base font-medium text-nh-text-secondary mb-1.5">
          {t('order.budgetCad')}
        </label>
        {/* An amount of money is written from left to right. */}
        <div className="relative" dir="ltr">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-nh-text-muted text-base">
            $
          </span>
          <input
            id="order-budget"
            type="number"
            min="0"
            step="0.01"
            className="w-full rounded-nh-input bg-nh-surface pl-8 pr-4 py-2.5 text-base text-nh-text placeholder:text-nh-text-muted border border-nh-border transition-all duration-200 focus:border-nh-primary focus:outline-none focus:ring-1 focus:ring-nh-primary"
            placeholder="0.00"
            value={budgetDollars}
            onChange={(e) => setBudgetDollars(e.target.value)}
          />
        </div>
      </div>

      {draft.packageId && draft.businessName && !draft.rebooking && (
        <p className="text-base text-nh-text">
          {t('order.askFirst', { name: draft.businessName })}
        </p>
      )}

      {/* Error / Success */}
      {error && (
        <div className="p-3 rounded-nh-card bg-nh-danger/10 border border-nh-danger/20">
          <p className="text-base text-nh-danger">{t(error)}</p>
        </div>
      )}
      {success && (
        <div className="p-3 rounded-nh-card bg-nh-success/10 border border-nh-success/20">
          <p className="text-base text-nh-success">{t('order.sent')}</p>
        </div>
      )}

      {/* Guest prompt */}
      {!token && (
        <div className="p-3 rounded-nh-card bg-nh-primary/10 border border-nh-primary/20">
          <p className="text-base text-nh-text-secondary">
            {t('order.loginNote')}
          </p>
        </div>
      )}

      {/* Navigation */}
      <div className="flex gap-3 pt-2">
        <NHButton variant="secondary" onClick={onBack} type="button" disabled={submitting}>
          {t('order.back')}
        </NHButton>
        <NHButton
          onClick={handleSubmit}
          type="button"
          className="flex-1"
          loading={submitting}
          disabled={success}
        >
          {t(token ? 'order.send' : 'order.loginSend')}
        </NHButton>
      </div>
    </div>
  );
}
