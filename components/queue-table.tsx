'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { TierBadge } from '@/components/tier-badge';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CASE_STATUSES } from '@/lib/cases';
import type { Tier } from '@/lib/detect/types';
import { ALL, OPEN, branchesIn, filterQueue, type QueueFilters } from '@/lib/queue';
import type { QueueRow } from '@/lib/supabase/queries';

const peso = (n: number) => `₱${n.toLocaleString('en-PH')}`;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
const EDGE: Record<Tier, string> = {
  Review: 'border-l-4 border-l-red-500',
  Watch: 'border-l-4 border-l-amber-400',
  Low: 'border-l-4 border-l-emerald-500',
};

function Tile({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={`rounded-xl border p-4 ${tone}`}>
      <div className="text-3xl font-semibold tabular-nums">{value}</div>
      <div className="text-sm">{label}</div>
    </div>
  );
}

function FilterSelect({ label, value, options, onChange }: {
  label: string; value: string; options: [string, string][]; onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-md border bg-background px-3 text-sm font-normal normal-case tracking-normal text-foreground">
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );
}

const Head = ({ children, className }: { children: ReactNode; className?: string }) => (
  <TableHead className={`h-11 text-xs font-semibold uppercase tracking-wide text-muted-foreground ${className ?? ''}`}>{children}</TableHead>
);

export function QueueTable({ rows }: { rows: QueueRow[] }) {
  const router = useRouter();
  const [filters, setFilters] = useState<QueueFilters>({ tier: ALL, status: OPEN, branch: ALL });
  const set = (key: keyof QueueFilters) => (value: string) => setFilters((f) => ({ ...f, [key]: value }));
  const visible = filterQueue(rows, filters);
  const open = rows.filter((r) => r.status === null);
  const count = (tier: Tier) => open.filter((r) => r.tier === tier).length;
  const openCase = (id: string) => router.push(`?case=${encodeURIComponent(id)}`, { scroll: false });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Review: act first" value={count('Review')} tone="border-red-300 bg-red-50 text-red-900" />
        <Tile label="Watch: monitor" value={count('Watch')} tone="border-amber-300 bg-amber-50 text-amber-900" />
        <Tile label="Teller flagged" value={open.filter((r) => r.escalated).length} tone="border-orange-300 bg-orange-50 text-orange-900" />
        <Tile label="Open cases" value={open.length} tone="bg-card" />
      </div>

      <div className="flex flex-wrap items-end gap-4 rounded-xl border bg-card p-4">
        <FilterSelect label="Risk tier" value={filters.tier} onChange={set('tier')}
          options={[[ALL, 'All tiers'], ['Review', 'Review'], ['Watch', 'Watch'], ['Low', 'Low']]} />
        <FilterSelect label="Case status" value={filters.status} onChange={set('status')}
          options={[[OPEN, 'Open (no decision yet)'], [ALL, 'All'], ...CASE_STATUSES.map((s): [string, string] => [s, s])]} />
        <FilterSelect label="Branch" value={filters.branch} onChange={set('branch')}
          options={[[ALL, 'All branches'], ...branchesIn(rows).map((b): [string, string] => [b, b])]} />
        <p className="ml-auto text-sm text-muted-foreground">
          Showing {visible.length} of {rows.length} · highest risk first · click a row to open the case
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <Table className="text-base">
          <TableHeader className="bg-muted/60">
            <TableRow>
              <Head>Risk</Head>
              <Head>Case</Head>
              <Head>Why it was flagged</Head>
              <Head>Activity</Head>
              <Head>Branches</Head>
              <Head>Last activity</Head>
              <Head>Status</Head>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((r) => (
              <TableRow key={r.id} onClick={() => openCase(r.id)} className={`cursor-pointer align-top ${EDGE[r.tier]}`}>
                <TableCell className="py-4"><TierBadge tier={r.tier} score={r.score} /></TableCell>
                <TableCell className="py-4">
                  <Link href={{ query: { case: r.id } }} scroll={false} onClick={(e) => e.stopPropagation()}
                    className="font-mono font-semibold underline-offset-4 hover:underline">
                    {r.id}
                  </Link>
                  <div className="text-sm text-muted-foreground">
                    {r.receiverCount} receiver ID{r.receiverCount === 1 ? '' : 's'}
                  </div>
                </TableCell>
                <TableCell className="max-w-sm py-4 whitespace-normal">
                  {r.topReason ?? <span className="text-muted-foreground">Flagged by a teller</span>}
                  {r.ruleCount > 1 && <div className="text-sm text-muted-foreground">+ {r.ruleCount - 1} more rule{r.ruleCount === 2 ? '' : 's'}</div>}
                </TableCell>
                <TableCell className="py-4 whitespace-normal text-sm">
                  {r.senders !== null && <div>{r.senders} senders</div>}
                  {r.txns !== null && <div>{r.txns} claims</div>}
                  {r.totalAmount !== null && <div className="font-medium">{peso(r.totalAmount)}</div>}
                  {r.senders === null && r.txns === null && r.totalAmount === null && '—'}
                </TableCell>
                <TableCell className="py-4">
                  <div className="flex flex-wrap gap-1">
                    {r.branchIds.map((b) => <Badge key={b} variant="outline">{b}</Badge>)}
                    {r.branchIds.length === 0 && '—'}
                  </div>
                </TableCell>
                <TableCell className="py-4 whitespace-normal">
                  {r.lastActivity ? (<><div>{day(r.lastActivity)}</div><div className="text-sm text-muted-foreground">{time(r.lastActivity)}</div></>) : '—'}
                </TableCell>
                <TableCell className="py-4 whitespace-normal">
                  <div className="flex flex-col items-start gap-1">
                    {r.escalated && <Badge className="bg-orange-500 text-white">Teller flagged</Badge>}
                    {r.status ? <Badge variant="secondary">{r.status}</Badge> : <Badge variant="outline">Needs review</Badge>}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {visible.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No clusters match these filters.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
