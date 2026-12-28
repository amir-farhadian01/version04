import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { cancelOrder } from '../../services/orders.js';
import { useLanguage } from '../../i18n';
import { orderErrorWord } from '../../lib/orderErrorWord.js';
import { NHButton } from '../ui/NHButton.js';

/** The customer cancels until the work starts. The business sees the reason. */
export function CancelOrder({ orderId, onSettled }: { orderId: string; onSettled: () => void }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [tooShort, setTooShort] = useState(false);
  const cancellation = useMutation({
    mutationFn: () => cancelOrder(orderId, reason.trim()),
    onSettled,
  });

  if (!open) {
    return <NHButton variant="ghost" onClick={() => setOpen(true)}>{t('order.off1')}</NHButton>;
  }
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const missing = reason.trim().length < 5;
        setTooShort(missing);
        if (!missing) cancellation.mutate();
      }}
    >
      <label className="block text-sm text-nh-text">
        {t('order.offWhy')}
        <textarea
          value={reason}
          dir="auto"
          maxLength={500}
          onChange={(event) => { setReason(event.target.value); setTooShort(false); }}
          className="mt-2 w-full min-h-[72px] rounded-md border border-nh-border bg-nh-surface p-3 text-sm text-nh-text"
        />
      </label>
      {tooShort && <p role="alert" className="text-sm text-nh-danger">{t('order.offShort')}</p>}
      {cancellation.isError && (
        <p role="alert" className="text-sm text-nh-danger">
          {t(orderErrorWord(cancellation.error, 'order.offFailed'))}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <NHButton type="submit" loading={cancellation.isPending}>{t('order.offConfirm')}</NHButton>
        <NHButton type="button" variant="ghost" disabled={cancellation.isPending} onClick={() => setOpen(false)}>{t('order.keep')}</NHButton>
      </div>
    </form>
  );
}
