'use client';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { DecisionForm } from '@/components/decision-form';
import { TierBadge } from '@/components/tier-badge';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { shortToken, TIER_STYLE, type TellerAction } from '@/lib/cases';
import { DEFAULT_CONFIG } from '@/lib/detect/config';
import { summarize } from '@/lib/detect/summary';
import type { Tier } from '@/lib/detect/types';
import { BASE_PATH } from '@/lib/paths';
import type { CaseDetail } from '@/lib/supabase/queries';

const FAST_CLAIM_MINUTES = DEFAULT_CONFIG.r3.maxMinutes;
const peso = (n: number) => `₱${n.toLocaleString('en-PH')}`;
const when = (iso: string) =>
  new Date(iso).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const METER: Record<Tier, string> = { Low: 'bg-emerald-500', Watch: 'bg-amber-400', Review: 'bg-red-500' };
const ACTION_STYLE: Record<TellerAction, string> = {
  Cleared: 'border-emerald-300 bg-emerald-100 text-emerald-900',
  Escalate: 'border-amber-300 bg-amber-100 text-amber-900',
  Hold: 'border-red-300 bg-red-100 text-red-900',
};

function Section({ title, hint, children, className = '' }: { title: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`space-y-3 ${className}`}>
      <div className="flex items-baseline justify-between gap-3 border-b pb-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-foreground">{title}</h3>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-3">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

/** Opens in the middle of the screen when the URL has ?case=<id>. Closing drops the param so back/forward work. */
export function CaseDrawer({
  detail, canDecide = true, rawIds = {},
}: { detail: CaseDetail | null; canDecide?: boolean; rawIds?: Record<string, string> }) {
  const router = useRouter();
  const pathname = usePathname();
  const close = () => {
    const params = new URLSearchParams(window.location.search);
    params.delete('case');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  return (
    <Dialog open={detail !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent>{detail && <CaseBody detail={detail} canDecide={canDecide} rawIds={rawIds} />}</DialogContent>
    </Dialog>
  );
}

function CaseBody({ detail: d, canDecide, rawIds }: { detail: CaseDetail; canDecide: boolean; rawIds: Record<string, string> }) {
  const escalations = d.actions.filter((a) => a.action !== 'Cleared').length;
  const summary = summarize({ ...d, escalations });
  const branches = d.stats.branchIds ?? [];
  const fastClaims = d.claims.filter((c) => c.minutesToClaim <= FAST_CLAIM_MINUTES).length;
  return (
    <>
      <div className="space-y-3 border-b bg-muted/40 px-6 pt-5 pb-4 pr-14">
        <div className="flex flex-wrap items-center gap-3">
          <DialogTitle>Case {d.id}</DialogTitle>
          <TierBadge tier={d.tier} score={d.score} />
          {d.status && <Badge variant="secondary">Decision: {d.status}</Badge>}
          {escalations > 0 && <Badge className="bg-amber-500 text-white">Teller flagged ×{escalations}</Badge>}
        </div>
        <div className="flex items-center gap-3">
          <div className="h-2.5 w-48 overflow-hidden rounded-full bg-black/10" aria-hidden>
            <div className={`h-full ${METER[d.tier]}`} style={{ width: `${Math.min(100, d.score)}%` }} />
          </div>
          <span className="text-sm font-medium tabular-nums">Risk score {d.score} / 100</span>
        </div>
        <DialogDescription>A lead for review, not a verdict. Staff decide.</DialogDescription>
      </div>

      <div className="space-y-7 overflow-y-auto px-6 py-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Receiver IDs" value={d.receiverTokens.length} />
          <Stat label="Unique senders" value={d.stats.senders ?? '—'} />
          <Stat label="Branches" value={d.stats.branches ?? branches.length} />
          <Stat label="Claims" value={d.claims.length} />
          <Stat label="Total amount" value={d.stats.totalAmount != null ? peso(d.stats.totalAmount) : '—'} />
          <Stat label="Claimed within" value={d.stats.windowHours != null ? `${d.stats.windowHours} h` : '—'} />
        </div>

        <div className="grid gap-7 lg:grid-cols-5">
          <div className="space-y-7 lg:col-span-3">
            <Section title="Why it was flagged" hint="Points add up to the risk score">
              <ul className="space-y-3">
                {d.hits.map((h) => (
                  <li key={h.rule} className="space-y-1">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 rounded bg-foreground px-1.5 py-0.5 font-mono text-xs text-background">{h.rule}</span>
                      <span className="flex-1 text-base leading-snug">{h.reason}</span>
                      <span className="font-mono text-base font-semibold">+{h.points}</span>
                    </div>
                    <div className="ml-10 h-1.5 rounded-full bg-black/5">
                      <div className={`h-full rounded-full ${METER[d.tier]}`} style={{ width: `${Math.min(100, h.points)}%` }} />
                    </div>
                  </li>
                ))}
                {d.hits.length === 0 && <li className="text-muted-foreground">No rule fired. A teller flagged this receiver.</li>}
                {d.boost > 0 && (
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 rounded bg-amber-500 px-1.5 py-0.5 font-mono text-xs text-white">Staff</span>
                    <span className="flex-1 text-base leading-snug">Teller escalations and holds</span>
                    <span className="font-mono text-base font-semibold">+{d.boost}</span>
                  </li>
                )}
                <li className="flex items-center gap-3 border-t pt-2 text-base font-semibold">
                  <span className="flex-1">Total (capped at 100)</span>
                  <span className="font-mono">{d.score}</span>
                </li>
              </ul>
            </Section>

            <Section title="What to do next" hint="Predefined text from the rules · advisory">
              <div className={`space-y-2 rounded-xl border p-4 text-base leading-relaxed ${TIER_STYLE[d.tier]}`}>
                <p>{summary.observed}</p>
                <p>{summary.whyItMatches}</p>
                <p className="font-semibold">Next step: {summary.nextStep}</p>
              </div>
            </Section>
          </div>

          <div className="space-y-7 lg:col-span-2">
            <Section title={`Receiver IDs (${d.receiverTokens.length})`} hint={d.receiverTokens.length > 1 ? 'Linked by shared senders' : undefined}>
              <ul className="space-y-2">
                {d.receiverTokens.map((t) => (
                  <li key={t} className="rounded-lg border bg-card px-3 py-2">
                    <div className="font-mono text-base font-semibold">{rawIds[t] ?? `ID ending ${shortToken(t)}`}</div>
                    {rawIds[t] && <div className="font-mono text-xs text-muted-foreground">token {shortToken(t)}</div>}
                  </li>
                ))}
              </ul>
            </Section>
            <Section title="Claim branches">
              <div className="flex flex-wrap gap-2">
                {branches.map((b) => <Badge key={b} variant="outline" className="h-7 px-3 text-sm">{b}</Badge>)}
                {branches.length === 0 && <span className="text-muted-foreground">—</span>}
              </div>
            </Section>
          </div>
        </div>

        <Section title={`Claims (${d.claims.length})`} hint={fastClaims ? `${fastClaims} picked up within ${FAST_CLAIM_MINUTES} min` : undefined}>
          <div className="max-h-72 overflow-y-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Money available</th>
                  <th className="px-3 py-2 font-medium">Branch</th>
                  <th className="px-3 py-2 text-right font-medium">Amount</th>
                  <th className="px-3 py-2 text-right font-medium">Picked up after</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {d.claims.map((c) => (
                  <tr key={c.id} className={c.minutesToClaim <= FAST_CLAIM_MINUTES ? 'bg-amber-50' : undefined}>
                    <td className="px-3 py-2">{when(c.ts)}</td>
                    <td className="px-3 py-2 font-medium">{c.branch}</td>
                    <td className="px-3 py-2 text-right font-mono">{peso(c.amount)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{c.minutesToClaim} min</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Teller activity">
          {d.actions.length === 0 && <p className="text-muted-foreground">No teller has checked this receiver yet.</p>}
          <ul className="space-y-2">
            {d.actions.map((a, i) => (
              <li key={`${a.createdAt}-${i}`} className="flex flex-wrap items-center gap-3 rounded-lg border bg-card px-3 py-2">
                <Badge variant="outline" className={ACTION_STYLE[a.action]}>{a.action}</Badge>
                <span className="font-medium">{a.branch ?? ''}</span>
                <span className="text-muted-foreground">{when(a.createdAt)}</span>
                {a.note && <span className="w-full text-sm">“{a.note}”</span>}
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Your decision" hint="Saved to the audit log">
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              {canDecide ? <DecisionForm key={`${d.id}-${d.reviews.length}`} detail={d} /> : <p className="text-muted-foreground">Only investigators can record a decision.</p>}
            </div>
            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Previous decisions</h4>
              {d.reviews.length === 0 && <p className="text-sm text-muted-foreground">None yet.</p>}
              {d.reviews.map((r, i) => (
                <p key={`${r.createdAt}-${i}`} className="rounded-lg border bg-card px-3 py-2 text-sm">
                  <span className="font-medium">{r.status}</span> · {when(r.createdAt)}
                  {r.fraudType && <span className="block text-muted-foreground">{r.fraudType}{r.pesoLoss ? ` · ${peso(r.pesoLoss)}` : ''}</span>}
                  {r.note && <span className="block text-muted-foreground">“{r.note}”</span>}
                </p>
              ))}
              <a href={`${BASE_PATH}/api/cases/${d.id}/export`} className="inline-block text-sm font-medium underline underline-offset-4">
                Export case summary (.md) for compliance
              </a>
            </div>
          </div>
        </Section>
      </div>
    </>
  );
}
