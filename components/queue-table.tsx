'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TierBadge } from '@/components/tier-badge';
import { CASE_STATUSES } from '@/lib/cases';
import { ALL, OPEN, branchesIn, filterQueue, type QueueFilters } from '@/lib/queue';
import type { QueueRow } from '@/lib/supabase/queries';

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';

function FilterSelect({ label, value, options, onChange }: {
  label: string; value: string; options: [string, string][]; onChange: (v: string) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-8 rounded-md border bg-background px-2">
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );
}

export function QueueTable({ rows }: { rows: QueueRow[] }) {
  const [filters, setFilters] = useState<QueueFilters>({ tier: ALL, status: OPEN, branch: ALL });
  const set = (key: keyof QueueFilters) => (value: string) => setFilters((f) => ({ ...f, [key]: value }));
  const visible = filterQueue(rows, filters);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-4">
        <FilterSelect label="Tier" value={filters.tier} onChange={set('tier')}
          options={[[ALL, 'All'], ['Review', 'Review'], ['Watch', 'Watch'], ['Low', 'Low']]} />
        <FilterSelect label="Status" value={filters.status} onChange={set('status')}
          options={[[OPEN, 'Open'], [ALL, 'All'], ...CASE_STATUSES.map((s): [string, string] => [s, s])]} />
        <FilterSelect label="Branch" value={filters.branch} onChange={set('branch')}
          options={[[ALL, 'All'], ...branchesIn(rows).map((b): [string, string] => [b, b])]} />
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tier</TableHead>
            <TableHead>Cluster</TableHead>
            <TableHead>Top reason</TableHead>
            <TableHead>Branches</TableHead>
            <TableHead>Last activity</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((r) => (
            <TableRow key={r.id}>
              <TableCell><TierBadge tier={r.tier} score={r.score} /></TableCell>
              <TableCell>
                <Link href={{ query: { case: r.id } }} scroll={false} className="font-mono underline-offset-4 hover:underline">
                  {r.id}
                </Link>
              </TableCell>
              <TableCell className="max-w-md whitespace-normal">
                {r.topReason ?? <span className="text-muted-foreground">Flagged by staff</span>}
              </TableCell>
              <TableCell>{r.branchIds.join(', ') || '—'}</TableCell>
              <TableCell>{when(r.lastActivity)}</TableCell>
              <TableCell className="space-x-1">
                {r.escalated && <Badge>Teller escalated</Badge>}
                {r.status && <Badge variant="secondary">{r.status}</Badge>}
              </TableCell>
            </TableRow>
          ))}
          {visible.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-muted-foreground">No clusters match these filters.</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
