import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { OrderDraft } from '../../services/orderDraft.js';
import { loadDraft, saveDraftLocally, startAutoSave } from '../../services/orderDraft.js';
import { useLanguage } from '../../i18n/index.js';
import { orderErrorWord } from '../../lib/orderErrorWord.js';
import { useAuthStore } from '../../store/authStore.js';
import { getRebooking, rebookingDraft, rebookingText, type Rebooking } from '../../services/rebooking.js';
import CategoryStep from './steps/CategoryStep.js';
import DetailsStep from './steps/DetailsStep.js';
import LocationStep from './steps/LocationStep.js';
import ReviewStep from './steps/ReviewStep.js';

const TOTAL_STEPS = 4;

const STEP_LABELS = [
  { step: 1, label: 'order.wCategory' },
  { step: 2, label: 'order.tabDetails' },
  { step: 3, label: 'order.wLocation' },
  { step: 4, label: 'order.wReview' },
] as const;

interface PreselectedInfo {
  id: string;
  name: string;
  categoryId?: string;
  categoryName?: string;
  businessId?: string;
  businessName?: string;
  price?: number;
  description?: string;
  bookingMode?: string;
}

export default function OrderWizard() {
  const rebookId = useSearchParams()[0].get('rebook');
  return rebookId ? <RebookWizard key={rebookId} orderId={rebookId} /> : <Wizard />;
}

/** A new request that starts from a finished or cancelled order. */
function RebookWizard({ orderId }: { orderId: string }) {
  const { t } = useLanguage();
  const { data, error } = useQuery({
    queryKey: ['rebooking', orderId], queryFn: () => getRebooking(orderId), retry: false, gcTime: 0, staleTime: Infinity,
  });
  if (data) return <Wizard rebooking={data} />;
  return (
    <div className="min-h-screen bg-nh-bg p-6 text-center text-sm text-nh-text">
      {error ? (
        <div role="alert" className="space-y-3">
          <p>{t(orderErrorWord(error, 'order.rbFailed'))}</p>
          <Link to="/explore" className="text-nh-primary underline">{t('order.chooseService')}</Link>
        </div>
      ) : <p role="status">{t('order.rbLoading')}</p>}
    </div>
  );
}

function RebookingCard({ rebooking }: { rebooking: Rebooking }) {
  const { t, money } = useLanguage();
  const { price, text } = rebookingText(rebooking, { t, money });
  return (
    <div className="mb-4 bg-nh-primary/10 border border-nh-primary/30 rounded-xl p-4 space-y-1 text-base text-nh-text">
      <h1 className="text-2xl font-extrabold">{t('order.rbTitle', { name: rebooking.serviceName })}</h1>
      {price && <p className="font-medium text-nh-primary">{t('order.rbPrice', { price })}</p>}
      <p>{text}</p>
      <p className="text-nh-text-secondary">{t('order.rbNote')}</p>
    </div>
  );
}

function Wizard({ rebooking }: { rebooking?: Rebooking }) {
  const { t, money, number } = useLanguage();
  const [searchParams] = useSearchParams();
  const preselectedServiceId = searchParams.get('serviceId') ?? undefined;
  const preselectedPackageId = searchParams.get('packageId') ?? undefined;
  const preselectedBusinessId = searchParams.get('businessId') ?? undefined;

  const [preselectedInfo, setPreselectedInfo] = useState<PreselectedInfo | null>(null);
  const [preselectedLoading, setPreselectedLoading] = useState<boolean>(
    !!(preselectedServiceId || preselectedPackageId),
  );
  const [draft, setDraft] = useState<OrderDraft>(() => {
    if (rebooking) return rebookingDraft(rebooking);
    const saved = loadDraft();
    const base = saved ?? { step: 1, updatedAt: new Date().toISOString() };
    // What was saved for another choice must not name or price this one.
    const otherChoice = preselectedPackageId ? preselectedPackageId !== base.packageId : preselectedServiceId && (preselectedServiceId !== base.serviceId || base.packageId);
    if (otherChoice) {
      for (const key of ['serviceId', 'serviceCatalogId', 'serviceName', 'packageId', 'packageName', 'categoryId', 'categoryName', 'businessId', 'businessName', 'budgetCents'] as const) delete base[key];
    }
    if (preselectedServiceId) base.serviceId = preselectedServiceId;
    if (preselectedPackageId) base.packageId = preselectedPackageId;
    if (preselectedBusinessId) base.businessId = preselectedBusinessId;
    return base;
  });
  const [currentStep, setCurrentStep] = useState<number>(draft.step);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saved' | 'saving'>('idle');
  const draftRef = useRef(draft);

  // Keep ref in sync
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  const updateDraft = useCallback((patch: Partial<OrderDraft>) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch, updatedAt: new Date().toISOString() };
      // Kept out of the saved draft, which belongs to a new request.
      if (!next.rebooking) saveDraftLocally(next);
      return next;
    });
  }, []);

  // Fetch preselected service info by serviceId
  useEffect(() => {
    if (!preselectedServiceId) return;

    let cancelled = false;
    async function fetchService() {
      setPreselectedLoading(true);
      try {
        const res = await fetch(`/api/service-catalog/${preselectedServiceId}`);
        if (cancelled) return;
        if (res.ok) {
          const json = await res.json() as { id: string; name: string; price?: number; description?: string };
          if (json?.id) {
            // Not through `api`: it would send a guest, who may fill in this form, to the sign-in page.
            const token = useAuthStore.getState().token;
            const categoryRes = await fetch(
              `/api/service-catalog/${preselectedServiceId}/schema`,
              token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
            );
            let categoryId: string | undefined;
            let categoryName: string | undefined;
            if (categoryRes.ok) {
              const catJson = await categoryRes.json() as { serviceCatalog?: { id: string; name?: string }; breadcrumbs?: { id: string; name: string }[] };
              categoryId = catJson?.serviceCatalog?.id;
              categoryName = catJson?.breadcrumbs?.map((b) => b.name).join(' › ');
            }

            setPreselectedInfo({
              id: json.id,
              name: json.name,
              categoryId,
              categoryName,
              price: json.price,
              description: json.description,
            });
            updateDraft({
              serviceId: json.id,
              serviceCatalogId: json.id,
              serviceName: json.name,
              ...(categoryId ? { categoryId } : {}),
              ...(categoryName ? { categoryName } : {}),
            });
          }
        }
      } catch {
        // ignore fetch errors
      } finally {
        if (!cancelled) setPreselectedLoading(false);
      }
    }
    fetchService();
    return () => { cancelled = true; };
  }, [preselectedServiceId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch preselected package info by packageId
  useEffect(() => {
    if (!preselectedPackageId) return;

    let cancelled = false;
    async function fetchPackage() {
      setPreselectedLoading(true);
      try {
        const res = await fetch(`/api/service-catalog/package/${preselectedPackageId}`);
        if (cancelled) return;
        if (res.ok) {
          const json = await res.json() as { data?: { id: string; name: string; description?: string; price?: number; categoryId?: string; categoryName?: string; serviceId?: string; serviceName?: string; businessId?: string; businessName?: string; bookingMode?: string } };
          const pkg = json?.data;
          if (pkg?.id) {
            setPreselectedInfo({
              id: pkg.id,
              name: pkg.name,
              categoryId: pkg.categoryId,
              categoryName: pkg.categoryName,
              businessId: pkg.businessId,
              businessName: pkg.businessName,
              price: pkg.price,
              description: pkg.description,
              bookingMode: pkg.bookingMode,
            });
            updateDraft({
              packageId: pkg.id,
              packageName: pkg.name,
              serviceId: pkg.serviceId,
              serviceCatalogId: pkg.serviceId,
              serviceName: pkg.serviceName,
              ...(pkg.categoryId ? { categoryId: pkg.categoryId } : {}),
              ...(pkg.categoryName ? { categoryName: pkg.categoryName } : {}),
              ...(pkg.businessId ? { businessId: pkg.businessId } : {}),
              ...(pkg.businessName ? { businessName: pkg.businessName } : {}),
              ...(pkg.price ? { budgetCents: Math.round(pkg.price * 100) } : {}), // package prices are dollars; Order.budget is stored in cents
            });
          }
        }
      } catch {
        // ignore fetch errors
      } finally {
        if (!cancelled) setPreselectedLoading(false);
      }
    }
    fetchPackage();
    return () => { cancelled = true; };
  }, [preselectedPackageId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-advance past CategoryStep if service/package already selected
  useEffect(() => {
    if (currentStep === 1 && !preselectedLoading && (draft.serviceId || draft.packageId)) {
      setCurrentStep(2);
      updateDraft({ step: 2 });
    }
  }, [currentStep, preselectedLoading, draft.serviceId, draft.packageId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-save timer
  useEffect(() => {
    if (rebooking) return;
    const cleanup = startAutoSave(
      () => ({ ...draftRef.current, step: currentStep }),
      () => {
        setAutoSaveStatus('saved');
        setTimeout(() => setAutoSaveStatus('idle'), 2000);
      },
    );
    return cleanup;
  }, [currentStep, rebooking]);

  const goToStep = (step: number) => {
    const nextStep = Math.max(1, Math.min(TOTAL_STEPS, step));
    setCurrentStep(nextStep);
    updateDraft({ step: nextStep });
  };

  const handleNext = () => goToStep(currentStep + 1);
  const handleBack = () => goToStep(currentStep - 1);

  // Dead-end guard: the wizard requires a service/package selection to be usable. Bare /order/new
  // (no query params, no restored draft selection) must not strand the user — send them to the
  // service discovery surface instead. Saved drafts with a selection still resume normally.
  if (!preselectedServiceId && !preselectedPackageId && !draft.serviceId && !draft.packageId) {
    return <Navigate to="/explore" replace />;
  }

  // A saved request, or one whose details did not load, still says what it is for.
  const selected: Omit<PreselectedInfo, 'id'> | null = preselectedInfo ?? (rebooking ? null : { name: draft.packageName ?? draft.serviceName ?? '', categoryName: draft.categoryName });

  return (
    <div className="min-h-screen bg-nh-bg">
      <div className="mx-auto max-w-lg px-5 py-6">
        {rebooking && <RebookingCard rebooking={rebooking} />}

        {/* Loading state for preselected fetch */}
        {preselectedLoading && (
          <div className="mb-4 bg-nh-surface border border-nh-border rounded-lg p-8 flex items-center justify-center">
            <div className="animate-spin h-6 w-6 border-2 border-nh-primary border-t-transparent rounded-full" />
            <span className="ms-3 text-sm text-nh-text-secondary">{t('order.wLoading')}</span>
          </div>
        )}

        {/* Preselected service/package banner */}
        {selected?.name && !preselectedLoading && (
          <div className="mb-6 flex items-end justify-between gap-4">
            <div className="flex-1">
              <h1 className="text-[32px] font-extrabold leading-tight text-nh-text">
                {selected.name}
              </h1>
              {draft.packageId && draft.serviceName && draft.serviceName !== selected.name && (
                <div className="mt-1 text-base text-nh-text-secondary">{draft.serviceName}</div>
              )}
              {selected.categoryName && (
                <div className="mt-1 text-base text-nh-text-secondary">{selected.categoryName}</div>
              )}
              {selected.businessName && (
                <div className="text-base text-nh-text-secondary">{t('order.by', { name: selected.businessName })}</div>
              )}
              {selected.price !== undefined && selected.price > 0 && (
                <div className="mt-1 text-xl font-bold text-nh-text">
                  {preselectedPackageId ? money(selected.price) : t('order.from', { price: money(selected.price) })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* How far the request is */}
        <div className="mb-7">
          <p className="mb-2 text-base font-bold text-nh-text">
            {t('order.step', { n: number(currentStep), total: number(TOTAL_STEPS), name: t(STEP_LABELS[currentStep - 1].label) })}
          </p>
          <div aria-hidden="true" className="flex gap-1.5">
            {STEP_LABELS.map(({ step }) => (
              <span key={step} className={`h-2 flex-1 rounded-full ${step <= currentStep ? 'bg-nh-primary' : 'bg-nh-border'}`} />
            ))}
          </div>
        </div>

        {/* Auto-save indicator */}
        {autoSaveStatus !== 'idle' && (
          <div className="mb-4 flex items-center justify-end gap-2 text-xs text-nh-success">
            <svg className="h-3 w-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
            </svg>
            {t('order.draftSaved')}
          </div>
        )}

        {/* Step Content */}
        {currentStep === 1 && (
          <CategoryStep draft={draft} onUpdate={updateDraft} onNext={handleNext} />
        )}
        {currentStep === 2 && (
          <DetailsStep
            draft={draft}
            onUpdate={updateDraft}
            onNext={handleNext}
            onBack={handleBack}
          />
        )}
        {currentStep === 3 && (
          <LocationStep draft={draft} onUpdate={updateDraft} onNext={handleNext} onBack={handleBack} />
        )}
        {currentStep === 4 && (
          <ReviewStep draft={draft} onUpdate={updateDraft} onBack={handleBack} />
        )}
      </div>
    </div>
  );
}