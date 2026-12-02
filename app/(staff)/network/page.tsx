import { MousePointerClick } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { CaseDrawer } from '@/components/case-drawer';
import { NetworkGraph } from '@/components/network-graph';
import { requireRole } from '@/lib/auth';
import { demoRawIds } from '@/lib/demo-ids';
import { DEFAULT_CONFIG } from '@/lib/detect/config';
import { buildGraph } from '@/lib/detect/graph';
import { getCase, getNetworkData } from '@/lib/supabase/queries';

const WINDOWS = [7, 30];

function Row({ icon, title, text, clickable }: { icon: ReactNode; title: string; text: string; clickable?: boolean }) {
  return (
    <li className="flex gap-3">
      <div className="flex w-10 shrink-0 items-start justify-center pt-0.5">{icon}</div>
      <div className="min-w-0 space-y-0.5">
        <div className="text-sm font-semibold">{title}</div>
        <div className="text-sm leading-snug text-muted-foreground">{text}</div>
        {clickable !== undefined && (
          <div className={`inline-flex items-center gap-1 text-xs font-medium ${clickable ? 'text-emerald-700' : 'text-muted-foreground'}`}>
            {clickable ? <><MousePointerClick className="size-3.5" /> Click to open the case</> : 'Info only, not clickable'}
          </div>
        )}
      </div>
    </li>
  );
}
const circle = (fill: string, border: string) => (
  <span className="block size-6 rounded-full border-2 shadow-md" style={{ backgroundColor: fill, borderColor: border }} />
);
function Legend() {
  return (
    <aside className="h-fit space-y-4 rounded-2xl border bg-card p-4 shadow-md lg:sticky lg:top-20">
      <h2 className="border-b pb-2 text-sm font-semibold uppercase tracking-wide">How to read this</h2>
      <ul className="space-y-4">
        <Row icon={circle('#fca5a5', '#dc2626')} title="Review" text={`Receiver cluster scoring ${DEFAULT_CONFIG.tiers.review} or more. Act first.`} clickable />
        <Row icon={circle('#fde047', '#ca8a04')} title="Watch" text={`Receiver cluster scoring ${DEFAULT_CONFIG.tiers.watch} to ${DEFAULT_CONFIG.tiers.review - 1}. Keep monitoring.`} clickable />
        <Row icon={circle('#86efac', '#16a34a')} title="Low" text={`Receiver cluster scoring under ${DEFAULT_CONFIG.tiers.watch}. No action needed.`} clickable />
        <Row
          icon={<span className="rounded-md border bg-white px-1.5 py-0.5 text-[10px] font-bold shadow-sm">ID</span>}
          title="Name tag"
          text="Cluster ID and score. Appears when you zoom in. Same as clicking the circle."
          clickable
        />
        <Row icon={<span className="mt-1.5 block size-2.5 rounded-full border border-slate-400 bg-slate-300" />} title="Sender" text="A person who sent money to a receiver." clickable={false} />
        <Row
          icon={<span className="rounded-md border bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 shadow-sm">MKT</span>}
          title="Branch"
          text="Where the money was picked up."
          clickable={false}
        />
        <Row icon={<span className="mt-2.5 block h-0.5 w-8 rounded bg-slate-400" />} title="Line" text="Money moved. Thicker means more pesos." clickable={false} />
      </ul>
      <p className="border-t pt-3 text-xs text-muted-foreground">A bigger circle means more claims. Drag any node to move it. A flag is a lead for review, not a verdict.</p>
    </aside>
  );
}
export default async function NetworkPage({ searchParams }: PageProps<'/network'>) {
  const staff = await requireRole('investigator', 'hq', 'admin');
  const { days: rawDays, case: caseId } = await searchParams;
  const days = rawDays === '7' ? 7 : 30;

  const [{ txns, clusters }, detail] = await Promise.all([
    getNetworkData(),
    typeof caseId === 'string' ? getCase(caseId) : null,
  ]);
  const graph = buildGraph(txns, clusters, days);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-2xl font-semibold">Network</h1>
        <div className="flex gap-2 text-sm">
          {WINDOWS.map((d) => (
            <Link key={d} href={`?days=${d}`} className={`rounded-lg border px-4 py-1.5 font-medium shadow-sm ${d === days ? 'bg-foreground text-background' : 'bg-card hover:bg-secondary'}`}>
              Last {d} days
            </Link>
          ))}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <NetworkGraph nodes={graph.nodes} links={graph.links} days={days} />
        <Legend />
      </div>
      <CaseDrawer detail={detail} canDecide={staff.role !== 'hq'} rawIds={detail && staff.role !== 'hq' ? demoRawIds() : {}} />
    </div>
  );
}
