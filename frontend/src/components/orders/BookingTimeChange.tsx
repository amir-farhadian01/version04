import { useState } from 'react';
import { apiErrorCode, apiErrorMessage } from '../../lib/apiError.js';
import { bookingTime } from '../../lib/bookingTime.js';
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

const FULL: Record<BookingSide, string> = {
  customer: 'This business is full at the proposed time. The booking keeps its current time: decline, then propose another time.',
  business: 'Your business is already full at the proposed time. The booking keeps its current time: decline, then propose another time.',
};

/** Either side proposes another time before the work starts; it changes only when the other side accepts. */
export function BookingTimeChange({ orderId, side, scheduledAt, scheduleFlexibility, proposal, onChanged }: Props) {
  const [writing, setWriting] = useState(false);
  const [time, setTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      setError(code === 'CAPACITY_EXCEEDED' ? FULL[side] : apiErrorMessage(failure, 'Could not change the time. Try again.'));
      // Somebody else was faster: show what the booking looks like now.
      if (code === 'ORDER_CHANGED' || code === 'PROPOSAL_CLOSED' || code === 'PROPOSAL_OPEN') onChanged();
    } finally {
      setBusy(false);
    }
  };
  const answer = (what: 'accept' | 'decline' | 'withdraw') => proposal && void run(() => answerTimeProposal(orderId, proposal.id, what));

  const send = () => {
    const chosen = new Date(time);
    if (!time || Number.isNaN(chosen.getTime()) || chosen <= new Date()) {
      setError('Choose a date and time in the future.');
      return;
    }
    void run(() => proposeTime(orderId, chosen.toISOString()));
  };

  const open = proposal?.status === 'open' ? proposal : null;
  const mine = proposal?.proposedBy === side;
  const other = side === 'customer' ? 'business' : 'customer';
  const current = bookingTime(scheduledAt, scheduleFlexibility);

  return (
    <div className="space-y-2 text-sm text-nh-text">
      {open && (
        <p>
          {mine ? `You proposed a new time: ${bookingTime(open.startAt)}.` : `The ${other} proposes a new time: ${bookingTime(open.startAt)}.`}{' '}
          {mine ? `Waiting for the ${other}.` : ''} Until {mine ? 'then' : 'you accept'}, the current time stays: {current}.
        </p>
      )}
      {proposal?.status === 'declined' && !writing && (
        <p>
          {mine ? `The ${other} declined` : 'You declined'} {bookingTime(proposal.startAt)}. The booking keeps its current time.
        </p>
      )}
      {error && <p role="alert" className="text-nh-danger">{error}</p>}

      {open && !mine && (
        <div className="flex flex-wrap gap-2">
          <NHButton type="button" size="sm" loading={busy} onClick={() => answer('accept')}>Accept new time</NHButton>
          <NHButton type="button" size="sm" variant="secondary" disabled={busy} onClick={() => answer('decline')}>Decline new time</NHButton>
        </div>
      )}
      {open && mine && (
        <NHButton type="button" size="sm" variant="secondary" loading={busy} onClick={() => answer('withdraw')}>Withdraw proposal</NHButton>
      )}
      {!open && !writing && (
        <NHButton type="button" size="sm" variant="ghost" onClick={() => { setWriting(true); setError(null); }}>Propose another time</NHButton>
      )}
      {!open && writing && (
        <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); send(); }}>
          <label className="block">
            New date and time. The booking changes only when the {other} accepts.
            <input
              type="datetime-local"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className="mt-2 block w-full rounded-md border border-nh-border bg-nh-surface p-3 text-sm text-nh-text"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <NHButton type="submit" size="sm" loading={busy}>Send proposal</NHButton>
            <NHButton type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setWriting(false)}>Keep current time</NHButton>
          </div>
        </form>
      )}
    </div>
  );
}
