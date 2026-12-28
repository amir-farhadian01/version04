import { useState } from 'react';
import { apiErrorMessage } from '../../lib/apiError.js';
import { fetchContractBundle, saveContractDraft, sendContract, type ContractVersion } from '../../services/orderContracts.js';
import { NHButton } from '../ui/NHButton.js';

interface Props {
  orderId: string;
  service: string;
  packageName: string | null;
  price: number | null;
  currency: string;
  /** Date and time as the booking shows it. */
  time: string;
  address: string | null;
  description: string | null;
}

function startingText({ service, packageName, price, currency, time, address, description }: Props): string {
  return [
    `Service: ${service}`,
    packageName && `Package: ${packageName}`,
    price != null && `Price: ${currency} ${price.toFixed(2)}, paid by agreement or in person`,
    `Time: ${time}, or a later time that both sides accept`,
    address && `Place: ${address}`,
    description && `\nRequest of the customer:\n${description}`,
  ].filter(Boolean).join('\n');
}

/** The business writes a contract for a confirmed booking and sends it. It is optional. */
export function BookingContract(props: Props) {
  const { orderId, service, price, currency } = props;
  const [versions, setVersions] = useState<ContractVersion[] | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState<'loading' | 'saving' | 'sending' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const show = (all: ContractVersion[]) => {
    const [newest] = all;
    setVersions(all);
    setText(newest?.status === 'draft' ? newest.termsMarkdown : null);
  };
  const run = async (what: NonNullable<typeof busy>, request: () => Promise<void>, fallback: string) => {
    setBusy(what);
    setError(null);
    setSaved(false);
    try {
      await request();
    } catch (failure) {
      setError(apiErrorMessage(failure, fallback));
    } finally {
      setBusy(null);
    }
  };
  const load = () => run('loading', async () => {
    const { versions: all } = await fetchContractBundle(orderId);
    show([...all].sort((a, b) => b.versionNumber - a.versionNumber));
  }, 'Could not load the contract. Try again.');

  const save = () => saveContractDraft(orderId, {
    title: `Agreement for ${service}`.slice(0, 200), termsMarkdown: text!.trim(), amount: price, currency,
  });
  const write = (send: boolean) => {
    if (!text?.trim()) {
      setError('Write what you agree on.');
      return;
    }
    void run(send ? 'sending' : 'saving', async () => {
      const draft = await save();
      const earlier = (versions ?? []).filter(({ id }) => id !== draft.id);
      setVersions([draft, ...earlier]);
      if (!send) {
        setSaved(true);
        return;
      }
      await sendContract(orderId, draft.id);
      show([{ ...draft, status: 'sent' }, ...earlier]);
    }, send ? 'Could not send the contract. Try again.' : 'Could not save the contract. Try again.');
  };

  const problem = error && <p role="alert" className="text-nh-danger">{error}</p>;
  if (!versions) {
    return (
      <div className="space-y-2 text-base text-nh-text">
        {problem}
        <NHButton type="button" size="md" variant="ghost" loading={busy === 'loading'} onClick={() => void load()}>Contract (optional)</NHButton>
      </div>
    );
  }

  const draft = versions[0]?.status === 'draft' ? versions[0] : undefined;
  // Only the newest version that was sent counts.
  const current = versions.find(({ status }) => status === 'sent' || status === 'approved' || status === 'rejected');
  return (
    <section aria-label="Contract" className="space-y-2 text-base text-nh-text">
      <h4 className="font-semibold">Contract</h4>
      {current?.status === 'sent' && <p>Sent. The work can start after the customer approves it.</p>}
      {current?.status === 'approved' && <p>The customer approved the contract.</p>}
      {current?.status === 'rejected' && (
        <>
          <p>The customer declined the contract. The work can start after they approve a new version.</p>
          {current.reviewNote && <p>Reason: {current.reviewNote}</p>}
        </>
      )}
      {current && text === null && (
        <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md bg-nh-surface p-3 font-sans text-base">{current.termsMarkdown}</pre>
      )}
      {text === null && problem}
      {text === null ? (
        <>
          {(draft || current?.status !== 'approved') && (
          <>
            {!current && <p>A contract is optional. Once you send one, the work can start only after the customer approves it.</p>}
            <NHButton type="button" size="md" variant="secondary" disabled={busy !== null} onClick={() => { setText((draft ?? current)?.termsMarkdown ?? startingText(props)); setError(null); }}>
              {draft ? 'Continue the draft' : current ? 'Write a new version' : 'Write a contract'}
            </NHButton>
          </>
          )}
          {current?.status === 'sent' && (
            <NHButton type="button" size="md" variant="ghost" loading={busy === 'loading'} onClick={() => void load()}>Check for an answer</NHButton>
          )}
        </>
      ) : (
        <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); write(true); }}>
          <label className="block">
            What you agree on
            <textarea
              value={text}
              maxLength={20000}
              rows={10}
              onChange={(event) => { setText(event.target.value); setSaved(false); }}
              className="mt-2 block w-full rounded-md border border-nh-border bg-nh-surface p-3 text-base text-nh-text"
            />
          </label>
          {price != null && <p>The price is the price of the package: {currency} {price.toFixed(2)}.</p>}
          <p>Once you send it, the work can start only after the customer approves it.</p>
          {problem}
          {saved && <p role="status">Saved. The customer does not see it yet.</p>}
          <div className="flex flex-wrap gap-2">
            <NHButton type="submit" size="md" loading={busy === 'sending'} disabled={busy !== null}>Send to the customer</NHButton>
            <NHButton type="button" size="md" variant="secondary" loading={busy === 'saving'} disabled={busy !== null} onClick={() => write(false)}>Save for later</NHButton>
            <NHButton type="button" size="md" variant="ghost" disabled={busy !== null} onClick={() => { setText(null); setError(null); }}>Close</NHButton>
          </div>
        </form>
      )}
    </section>
  );
}
