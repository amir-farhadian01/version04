import { useState } from 'react';
import { neighbourhoodTime, typedTime, useLanguage, type WordKey } from '../../../i18n/index.js';
import { NHButton } from '../../../components/ui/NHButton.js';
import type { OrderDraft } from '../../../services/orderDraft.js';

interface LocationStepProps {
  draft: OrderDraft;
  onUpdate: (patch: Partial<OrderDraft>) => void;
  onNext: () => void;
  onBack: () => void;
}

const URGENCY_OPTIONS = [
  { value: 'normal' as const, label: 'order.normal' as const, desc: 'order.normalNote' as const },
  { value: 'high' as const, label: 'order.high' as const, desc: 'order.highNote' as const },
];

/** The longest address that the server takes. */
const LONGEST_ADDRESS = 300;

export default function LocationStep({ draft, onUpdate, onNext, onBack }: LocationStepProps) {
  const { t } = useLanguage();
  const [address, setAddress] = useState(draft.address ?? '');
  const [scheduledDate, setScheduledDate] = useState(draft.scheduledDate ? typedTime(new Date(draft.scheduledDate)) : '');
  const [urgency, setUrgency] = useState<'normal' | 'high'>(draft.urgency ?? 'normal');
  const [errors, setErrors] = useState<{ address?: WordKey; scheduledDate?: WordKey }>({});

  const minDate = typedTime(new Date());

  const validate = (): boolean => {
    const errs: typeof errors = {};
    if (address.trim().length < 5) {
      errs.address = 'order.lShort';
    }
    if (!scheduledDate) {
      errs.scheduledDate = 'order.lNoTime';
    } else if (neighbourhoodTime(scheduledDate) <= new Date()) {
      errs.scheduledDate = 'request.timePast';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleNext = () => {
    onUpdate({
      address: address.trim(),
      scheduledDate: scheduledDate ? neighbourhoodTime(scheduledDate).toISOString() : undefined,
      urgency,
    });
    if (validate()) {
      onNext();
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="mb-1 text-2xl font-extrabold text-nh-text">{t('order.lTitle')}</h2>
        <p className="text-base text-nh-text-secondary">
          {t('order.lNote')}
        </p>
      </div>

      {/* Address */}
      <div>
        <label htmlFor="order-address" className="block text-base font-medium text-nh-text-secondary mb-1.5">
          {t('order.lAddress')} <span className="text-nh-danger">*</span>
        </label>
        <input
          id="order-address"
          type="text"
          dir="auto"
          maxLength={LONGEST_ADDRESS}
          className="w-full rounded-nh-input bg-nh-surface px-4 py-2.5 text-base text-nh-text placeholder:text-nh-text-muted border border-nh-border transition-all duration-200 focus:border-nh-primary focus:outline-none focus:ring-1 focus:ring-nh-primary"
          aria-describedby="order-address-hint"
          placeholder="123 Main St, Toronto, ON M5V 1A1"
          value={address}
          onChange={(e) => { setAddress(e.target.value); setErrors((now) => ({ ...now, address: undefined })); }}
        />
        <p id="order-address-hint" className="mt-1 text-sm text-nh-text-secondary">
          {t('order.lHint')}
        </p>
        {errors.address && (
          <p className="text-sm text-nh-danger mt-1">{t(errors.address)}</p>
        )}
      </div>

      {/* Date/Time Picker */}
      <div>
        <label htmlFor="order-date" className="block text-base font-medium text-nh-text-secondary mb-1.5">
          {t('order.lTime')} <span className="text-nh-danger">*</span>
        </label>
        <input
          id="order-date"
          type="datetime-local"
          className="w-full rounded-nh-input bg-nh-surface px-4 py-2.5 text-base text-nh-text placeholder:text-nh-text-muted border border-nh-border transition-all duration-200 focus:border-nh-primary focus:outline-none focus:ring-1 focus:ring-nh-primary"
          value={scheduledDate}
          min={minDate}
          onChange={(e) => { setScheduledDate(e.target.value); setErrors((now) => ({ ...now, scheduledDate: undefined })); }}
        />
        {errors.scheduledDate && (
          <p className="text-sm text-nh-danger mt-1">{t(errors.scheduledDate)}</p>
        )}
      </div>

      {/* Urgency */}
      <div>
        <p className="block text-base font-medium text-nh-text-secondary mb-2">{t('order.urgency')}</p>
        <div className="grid grid-cols-2 gap-3">
          {URGENCY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setUrgency(opt.value)}
              className={`p-3 rounded-nh-card border text-start transition-all ${
                urgency === opt.value
                  ? 'border-nh-primary bg-nh-primary/10 text-nh-text'
                  : 'border-nh-border bg-nh-surface text-nh-text-secondary hover:border-nh-primary/30'
              }`}
            >
              <p className="text-base font-semibold">{t(opt.label)}</p>
              <p className="text-sm mt-0.5 opacity-70">{t(opt.desc)}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex gap-3 pt-2">
        <NHButton variant="secondary" onClick={onBack} type="button">
          {t('order.back')}
        </NHButton>
        <NHButton onClick={handleNext} type="button" className="flex-1">
          {t('order.continue')}
        </NHButton>
      </div>
    </div>
  );
}