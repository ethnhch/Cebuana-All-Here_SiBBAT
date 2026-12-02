'use client';

import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { DecisionForm } from '@/components/decision-form';
import { TierBadge } from '@/components/tier-badge';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { shortToken } from '@/lib/cases';
import { summarize } from '@/lib/detect/summary';
import { BASE_PATH } from '@/lib/paths';
import type { CaseDetail } from '@/lib/supabase/queries';

const peso = (n: number) => `₱${n.toLocaleString('en-PH')}`;
const when = (iso: string) =>
  new Date(iso).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

/** Opens when the URL has ?case=<id>. Closing drops the param so back/forward work. */
export function CaseDrawer({ detail, canDecide = true }: { detail: CaseDetail | null; canDecide?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const close = () => {
    const params = new URLSearchParams(window.location.search);
    params.delete('case');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return (
    <Sheet open={detail !== null} onOpenChange={(open) => !open && close()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {detail && <CaseBody detail={detail} canDecide={canDecide} />}
      </SheetContent>
    </Sheet>
  );
}

function CaseBody({ detail: d, canDecide }: { detail: CaseDetail; canDecide: boolean }) {
  const summary = summarize({ ...d, escalations: d.actions.filter((a) => a.action !== 'Cleared').length });

  return (
    <>
      <SheetHeader>
        <SheetTitle className="flex items-center gap-2 font-mono">
          {d.id} <TierBadge tier={d.tier} score={d.score} />
          {d.status && <Badge variant="secondary">{d.status}</Badge>}
        </SheetTitle>
        <SheetDescription>A lead for review, not a verdict. Staff decide.</SheetDescription>
      </SheetHeader>

      <div className="space-y-6 px-4 pb-6">
        <Section title="Score breakdown">
          <ul className="space-y-1 text-sm">
            {d.hits.map((h) => (
              <li key={h.rule} className="flex gap-3">
                <span className="w-10 font-mono text-muted-foreground">{h.rule}</span>
                <span className="flex-1">{h.reason}</span>
                <span className="font-mono">+{h.points}</span>
              </li>
            ))}
            {d.boost > 0 && (
              <li className="flex gap-3">
                <span className="w-10 font-mono text-muted-foreground">Staff</span>
                <span className="flex-1">Teller escalations and holds</span>
                <span className="font-mono">+{d.boost}</span>
              </li>
            )}
            <li className="flex gap-3 border-t pt-1 font-medium">
              <span className="flex-1">Total (capped at 100)</span>
              <span className="font-mono">{d.score}</span>
            </li>
          </ul>
        </Section>

        <Section title="Summary">
          <div className="space-y-2 rounded-md border bg-muted/40 p-3 text-sm">
            <Badge variant="outline">Predefined summary · advisory</Badge>
            <p>{summary.observed}</p>
            <p>{summary.whyItMatches}</p>
            <p className="font-medium">Suggested next step: {summary.nextStep}</p>
          </div>
        </Section>

        <Section title={`Receivers (${d.receiverTokens.length}) and branches`}>
          <p className="font-mono text-sm">{d.receiverTokens.map(shortToken).join('  ')}</p>
          <p className="text-sm">{d.stats.branchIds?.join(', ') || '—'}</p>
        </Section>

        <Section title={`Claims (${d.claims.length})`}>
          <ol className="max-h-56 space-y-1 overflow-y-auto text-sm">
            {d.claims.map((c) => (
              <li key={c.id} className="flex gap-3">
                <span className="w-28 text-muted-foreground">{when(c.ts)}</span>
                <span className="w-10">{c.branch}</span>
                <span className="flex-1 text-right font-mono">{peso(c.amount)}</span>
                <span className="w-24 text-right text-muted-foreground">{c.minutesToClaim} min to claim</span>
              </li>
            ))}
          </ol>
        </Section>

        <Section title="Teller actions">
          {d.actions.length === 0 && <p className="text-sm text-muted-foreground">None yet.</p>}
          <ul className="space-y-1 text-sm">
            {d.actions.map((a, i) => (
              <li key={`${a.createdAt}-${i}`}>
                <Badge variant="outline">{a.action}</Badge> {a.branch ?? ''} · {when(a.createdAt)}
                {a.note && <span className="block text-muted-foreground">“{a.note}”</span>}
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Decision">
          {canDecide && <DecisionForm key={`${d.id}-${d.reviews.length}`} detail={d} />}
          {d.reviews.map((r, i) => (
            <p key={`${r.createdAt}-${i}`} className="text-xs text-muted-foreground">
              {when(r.createdAt)} · {r.status}{r.fraudType && ` · ${r.fraudType}`}{r.pesoLoss ? ` · ${peso(r.pesoLoss)}` : ''}
            </p>
          ))}
          <a href={`${BASE_PATH}/api/cases/${d.id}/export`} className="inline-block text-sm underline underline-offset-4">
            Export case summary (.md) for compliance
          </a>
        </Section>
      </div>
    </>
  );
}
