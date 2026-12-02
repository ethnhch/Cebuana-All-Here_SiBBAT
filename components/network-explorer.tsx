'use client';
import { Search, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState, type ReactNode } from 'react';
import { NetworkGraph } from '@/components/network-graph';
import { TierBadge } from '@/components/tier-badge';
import { Button } from '@/components/ui/button';
import type { GraphLink, GraphNode } from '@/lib/detect/graph';
import { filterGraph, nodeDetails, searchClusters, type ClusterNode } from '@/lib/detect/graph-view';
import type { Tier } from '@/lib/detect/types';

const TIERS: { tier: Tier; label: string; on: string }[] = [
  { tier: 'Review', label: 'Review', on: 'border-red-400 bg-red-100 text-red-900' },
  { tier: 'Watch', label: 'Watch', on: 'border-amber-400 bg-amber-100 text-amber-900' },
  { tier: 'Low', label: 'Low', on: 'border-emerald-400 bg-emerald-100 text-emerald-900' },
];
const peso = (n: number) => `₱${n.toLocaleString('en-PH')}`;
const senderName = (id: string) => `Sender …${id.slice(-6)}`;

/** Whether receiver IDs (UMID-…) can be searched, and if not, why. */
export type IdSearch = 'ok' | 'hidden' | 'no-key' | 'mismatch';
const ID_SEARCH_OFF: Partial<Record<IdSearch, string>> = {
  'no-key': 'Receiver ID search is off: TOKEN_HMAC_KEY is not set on the server. Use the same key that seeded the database.',
  mismatch: 'Receiver ID search is off: TOKEN_HMAC_KEY does not match the key that seeded the database.',
};

export function NetworkExplorer({ nodes, links, days, receiverIds, idSearch, legend }: {
  nodes: GraphNode[];
  links: GraphLink[];
  days: number;
  /** Demo receiver IDs per cluster, for search. Empty for roles that must not see them. */
  receiverIds: Record<string, string[]>;
  idSearch: IdSearch;
  legend: ReactNode;
}) {
  const router = useRouter();
  const [tiers, setTiers] = useState<Tier[]>(['Review', 'Watch', 'Low']);
  const [focus, setFocus] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const full = useMemo(() => ({ nodes, links }), [nodes, links]);
  const view = useMemo(() => filterGraph(full, { tiers, focus }), [full, tiers, focus]);
  const matches = useMemo(() => searchClusters(full, query, receiverIds), [full, query, receiverIds]);
  const details = selected ? nodeDetails(full, selected) : null;
  const focusMissing = focus !== null && !nodes.some((n) => n.id === focus);

  const openCase = (id: string) => router.push(`?days=${days}&case=${encodeURIComponent(id)}`, { scroll: false });
  const showOnly = (c: ClusterNode) => { setFocus(c.id); setSelected(c.id); setQuery(''); };
  const showAll = () => { setFocus(null); };
  const toggle = (t: Tier) => setTiers((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  const onNodeClick = (n: GraphNode) => {
    setSelected(n.id);
    if (n.kind === 'cluster') openCase(n.id);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-4 rounded-2xl border bg-card p-4 shadow-sm">
        <div className="relative w-full max-w-md">
          <label htmlFor="cluster-search" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Find a cluster
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="cluster-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && matches[0]) showOnly(matches[0]); if (e.key === 'Escape') setQuery(''); }}
              placeholder={idSearch === 'ok' ? 'Cluster ID (C-…) or receiver ID (UMID-…)' : 'Cluster ID (C-…)'}
              className="h-10 w-full rounded-lg border bg-background pr-9 pl-9 text-sm"
              autoComplete="off"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-secondary" aria-label="Clear search">
                <X className="size-4" />
              </button>
            )}
          </div>
          {ID_SEARCH_OFF[idSearch] && (
            <p className="mt-1.5 text-xs text-amber-800">{ID_SEARCH_OFF[idSearch]}</p>
          )}
          {query && (
            <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border bg-popover shadow-lg">
              {matches.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => showOnly(c)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-secondary">
                    <span className="font-mono font-semibold">{c.id}</span>
                    <TierBadge tier={c.tier} score={c.score} />
                    {receiverIds[c.id]?.length ? <span className="truncate font-mono text-xs text-muted-foreground">{receiverIds[c.id].join(', ')}</span> : null}
                  </button>
                </li>
              ))}
              {matches.length === 0 && (
                <li className="px-3 py-2 text-sm text-muted-foreground">
                  No cluster matches “{query}”.
                  {idSearch !== 'ok' && /[a-z]{3,}|\d{4,}/i.test(query) && !/^c-/i.test(query.trim()) && ' Receiver IDs cannot be searched right now.'}
                </li>
              )}
            </ul>
          )}
        </div>

        <div>
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Show tiers</span>
          <div className="flex gap-2">
            {TIERS.map(({ tier, label, on }) => (
              <button key={tier} type="button" onClick={() => toggle(tier)} aria-pressed={tiers.includes(tier)} disabled={focus !== null}
                className={`h-10 rounded-lg border px-4 text-sm font-medium transition-colors disabled:opacity-50 ${tiers.includes(tier) ? on : 'bg-background text-muted-foreground line-through'}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {focus && (
          <div className="flex items-end gap-3 self-end">
            <span className="rounded-lg border-2 border-blue-500 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-900">
              Showing only <span className="font-mono">{focus}</span>
            </span>
            <Button variant="outline" onClick={showAll}>Show all clusters</Button>
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-2">
          {focusMissing && <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm">{focus} has no claims in the last {days} days. Try the 30-day view or show all clusters.</p>}
          {view.nodes.length === 0 && !focusMissing
            ? <div className="flex h-[640px] items-center justify-center rounded-2xl border bg-white text-muted-foreground shadow-sm">No clusters match these filters.</div>
            : <NetworkGraph nodes={view.nodes} links={view.links} days={days} selectedId={selected} onNodeClick={onNodeClick} />}
        </div>
        <div className="space-y-4">
          <SelectedCard details={details} onOpen={openCase} onShowOnly={showOnly} onClose={() => setSelected(null)} focused={focus} />
          {legend}
        </div>
      </div>
    </div>
  );
}

function SelectedCard({ details: d, onOpen, onShowOnly, onClose, focused }: {
  details: ReturnType<typeof nodeDetails>;
  onOpen: (id: string) => void;
  onShowOnly: (c: ClusterNode) => void;
  onClose: () => void;
  focused: string | null;
}) {
  if (!d) {
    return (
      <div className="rounded-2xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
        Click any node to see its details here. Clicking a cluster also opens its case.
      </div>
    );
  }
  const n = d.node;
  const title = n.kind === 'cluster' ? n.id : n.kind === 'branch' ? `Branch ${n.label}` : senderName(n.id);
  return (
    <div className="space-y-3 rounded-2xl border-2 border-blue-500 bg-card p-4 shadow-md">
      <div className="flex items-start justify-between gap-2 border-b pb-2">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Selected {n.kind}</div>
          <div className="font-mono text-base font-semibold">{title}</div>
        </div>
        <button type="button" onClick={onClose} className="rounded p-1 text-muted-foreground hover:bg-secondary" aria-label="Clear selection"><X className="size-4" /></button>
      </div>

      {n.kind === 'cluster' && (
        <>
          <TierBadge tier={n.tier} score={n.score} />
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <Fact label="Claims" value={n.txns} />
            <Fact label="Senders" value={d.senders} />
            <Fact label="Received" value={peso(d.amount)} />
            <Fact label="Branches" value={d.branches.join(', ') || '—'} />
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => onOpen(n.id)}>Open case</Button>
            {focused !== n.id && <Button size="sm" variant="outline" onClick={() => onShowOnly(n)}>Show only this cluster</Button>}
          </div>
        </>
      )}

      {n.kind !== 'cluster' && (
        <>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <Fact label={n.kind === 'sender' ? 'Transfers sent' : 'Claims here'} value={d.transfers} />
            <Fact label={n.kind === 'sender' ? 'Total sent' : 'Total claimed'} value={peso(d.amount)} />
          </dl>
          <div className="space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {n.kind === 'sender' ? 'Sent money to' : 'Clusters claiming here'} ({d.clusters.length})
            </div>
            <ul className="max-h-64 space-y-1.5 overflow-y-auto">
              {d.clusters.map((c) => (
                <li key={c.id} className="flex items-center gap-2 rounded-lg border px-2 py-1.5">
                  <span className="font-mono text-sm font-semibold">{c.id}</span>
                  <TierBadge tier={c.tier} score={c.score} />
                  <button type="button" onClick={() => onOpen(c.id)} className="ml-auto text-xs font-medium underline underline-offset-2">Open</button>
                  <button type="button" onClick={() => onShowOnly(c)} className="text-xs font-medium underline underline-offset-2">Focus</button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg bg-muted/60 px-2 py-1.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
