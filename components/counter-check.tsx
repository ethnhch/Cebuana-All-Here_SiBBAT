'use client';

import { useState, type FormEvent } from 'react';
import { checkReceiver, recordAction, type Outcome } from '@/app/(staff)/counter/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NOTE_CHIPS, NOTE_MAX, TELLER_ACTIONS, TIER_STYLE, type CounterResult, type TellerAction } from '@/lib/cases';

const OFFLINE = 'Connection needed, verify manually.';
const DONE: Record<TellerAction, string> = {
  Cleared: 'Marked as cleared. Proceed with the claim.',
  Escalate: 'Escalated. An investigator can see it now.',
  Hold: 'On hold. Call your supervisor before releasing.',
};

export function CounterCheck() {
  const [rawId, setRawId] = useState('');
  const [result, setResult] = useState<CounterResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [chips, setChips] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);

  // Counter Check never answers from stale data: offline means verify by hand.
  async function call(request: () => Promise<Outcome>, onSuccess?: () => void) {
    if (!navigator.onLine) return setError(OFFLINE);
    setPending(true);
    setError(null);
    try {
      const outcome = await request();
      if (outcome.ok) {
        setResult(outcome.result);
        onSuccess?.();
      } else setError(outcome.error);
    } catch {
      setError(OFFLINE);
    } finally {
      setPending(false);
    }
  }

  function check(e: FormEvent) {
    e.preventDefault();
    setDone(null);
    call(() => checkReceiver(rawId));
  }

  function act(action: TellerAction) {
    const fullNote = [...chips, note.trim()].filter(Boolean).join('; ').slice(0, NOTE_MAX);
    call(() => recordAction(rawId, action, fullNote), () => setDone(DONE[action]));
  }

  function reset() {
    setRawId('');
    setResult(null);
    setDone(null);
    setChips([]);
    setNote('');
  }

  const toggleChip = (chip: string) =>
    setChips((list) => (list.includes(chip) ? list.filter((c) => c !== chip) : [...list, chip]));

  return (
    <div className="mx-auto max-w-md space-y-4">
      <form onSubmit={check} className="flex gap-2">
        <Input
          aria-label="Receiver ID"
          placeholder="Receiver ID"
          value={rawId}
          onChange={(e) => { setRawId(e.target.value); setResult(null); setDone(null); }}
          autoComplete="off"
          className="h-12 text-lg"
        />
        <Button type="submit" className="h-12 px-6 text-base" disabled={pending || !rawId.trim()}>Check</Button>
      </form>

      {error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 font-medium">{error}</p>}

      {result && (
        <section aria-live="polite" className={`space-y-3 rounded-xl border-2 p-5 ${TIER_STYLE[result.tier]}`}>
          <p className="text-3xl font-bold">{result.tier}</p>
          {result.reasons.length > 0 && (
            <ul className="list-disc space-y-1 pl-5">
              {result.reasons.map((r) => <li key={r}>{r}</li>)}
            </ul>
          )}
          <p className="text-lg font-medium">{result.advice}</p>
          {result.status && <p className="text-sm">Investigator status: {result.status}</p>}
        </section>
      )}

      {result && !done && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {NOTE_CHIPS.map((chip) => (
              <Button key={chip} type="button" size="sm" variant={chips.includes(chip) ? 'default' : 'outline'}
                aria-pressed={chips.includes(chip)} onClick={() => toggleChip(chip)}>
                {chip}
              </Button>
            ))}
          </div>
          <Input aria-label="Short note" placeholder="Short note (optional)" maxLength={80}
            value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="grid grid-cols-3 gap-2">
            {TELLER_ACTIONS.map((action) => (
              <Button key={action} type="button" className="h-14 text-base" disabled={pending}
                variant={action === 'Cleared' ? 'outline' : action === 'Hold' ? 'destructive' : 'default'}
                onClick={() => act(action)}>
                {action}
              </Button>
            ))}
          </div>
        </div>
      )}

      {done && (
        <div className="space-y-3">
          <p role="status" className="rounded-lg border p-4 font-medium">{done}</p>
          <Button type="button" variant="outline" className="h-12 w-full" onClick={reset}>Next customer</Button>
        </div>
      )}
    </div>
  );
}
