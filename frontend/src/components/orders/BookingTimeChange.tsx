import { useState } from 'react';
import { neighbourhoodTime, useLanguage, type WordKey } from '../../i18n';
import { apiErrorCode } from '../../lib/apiError.js';
import { orderErrorWord } from '../../lib/orderErrorWord.js';
import { answerTimeProposal, proposeTime, type BookingSide, type TimeProposal } from '../../services/orders.js';
import { NHButton } from '../ui/NHButton.js';

interface Props {
  orderId: string;
  /** Who looks at the booking. */
  side: BookingSide;
  scheduledAt: string | null;
  scheduleFlexibility: string | null;
  proposal: TimeProposal | null | undefined;
  onChanged: () => void;
}

/** Either side proposes another time before the work starts; it changes only when the other side accepts. */
export function BookingTimeChange({ orderId, side, scheduledAt, scheduleFlexibility, proposal, onChanged }: Props) {
  const { t, dir, language, bookingTime } = useLanguage();
  const isCustomer = side === 'customer';
  const [writing, setWriting] = useState(false);
  const [time, setTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<WordKey | null>(null);

  const run = async (request: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await request();
      setWriting(false);
      setTime('');
      onChanged();
    } catch (failure) {
      const code = apiErrorCode(failure);
      setError(code === 'CAPACITY_EXCEEDED' ? (isCustomer ? 'order.tFullCustomer' : 'order.tFullBusiness') : orderErrorWord(failure, 'order.tFailed'));
      // Somebody else was faster: show what the booking looks like now.
      if (code === 'ORDER_CHANGED' || code === 'PROPOSAL_CLOSED' || code === 'PROPOSAL_OPEN') onChanged();
    } finally {
      setBusy(false);
    }
  };
  const answer = (what: 'accept' | 'decline' | 'withdraw') => proposal && void run(() => answerTimeProposal(orderId, proposal.id, what));

  const send = () => {
    const chosen = neighbourhoodTime(time);
    if (!time || Number.isNaN(chosen.getTime()) || chosen <= new Date()) {
      setError('request.timePast');
      return;
    }
    void run(() => proposeTime(orderId, chosen.toISOString()));
  };

  const open = proposal?.status === 'open' ? proposal : null;
  const mine = proposal?.proposedBy === side;
  const current = bookingTime(scheduledAt, scheduleFlexibility);

  return (
    <div dir={dir} lang={language} className="space-y-2 text-base text-nh-text">
      {open && (
        <p>
          {t(mine ? (isCustomer ? 'order.tMineCustomer' : 'order.tMineBusiness') : (isCustomer ? 'order.tFromBusiness' : 'order.tFromCustomer'),
            { time: bookingTime(open.startAt), now: current })}
        </p>
      )}
      {proposal?.status === 'declined' && !writing && (
        <p>
          {t(mine ? (isCustomer ? 'order.tNoBusiness' : 'order.tNoCustomer') : 'order.tNoYou', { time: bookingTime(proposal.startAt) })}
        </p>
      )}
      {error && <p role="alert" className="text-nh-danger">{t(error)}</p>}

      {open && !mine && (
        <div className="flex flex-wrap gap-2">
          <NHButton type="button" size="md" loading={busy} onClick={() => answer('accept')}>{t('order.tAccept')}</NHButton>
          <NHButton type="button" size="md" variant="secondary" disabled={busy} onClick={() => answer('decline')}>{t('order.tDecline')}</NHButton>
        </div>
      )}
      {open && mine && (
        <NHButton type="button" size="md" variant="secondary" loading={busy} onClick={() => answer('withdraw')}>{t('order.tWithdraw')}</NHButton>
      )}
      {!open && !writing && (
        <NHButton type="button" size="md" variant="ghost" onClick={() => { setWriting(true); setError(null); }}>{t('order.tPropose')}</NHButton>
      )}
      {!open && writing && (
        <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); send(); }}>
          <label className="block">
            {t(isCustomer ? 'order.tNewCustomer' : 'order.tNewBusiness')}
            <input
              type="datetime-local"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className="mt-2 block w-full rounded-md border border-nh-border bg-nh-surface p-3 text-base text-nh-text"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <NHButton type="submit" size="md" loading={busy}>{t('order.tSend')}</NHButton>
            <NHButton type="button" size="md" variant="ghost" disabled={busy} onClick={() => setWriting(false)}>{t('order.tKeep')}</NHButton>
          </div>
        </form>
      )}
    </div>
  );
}
