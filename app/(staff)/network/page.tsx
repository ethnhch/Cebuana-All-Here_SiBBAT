import Link from 'next/link';
import { CaseDrawer } from '@/components/case-drawer';
import { NetworkGraph } from '@/components/network-graph';
import { requireRole } from '@/lib/auth';
import { demoRawIds } from '@/lib/demo-ids';
import { buildGraph } from '@/lib/detect/graph';
import { getCase, getNetworkData } from '@/lib/supabase/queries';

const WINDOWS = [7, 30];

function Led({ color, label }: { color: string; label: string }) {
  return (
    <li className="flex items-center gap-2 font-medium">
      <span className="size-3.5 rounded-full" style={{ backgroundColor: color, boxShadow: `0 0 8px 2px ${color}` }} />
      {label}
    </li>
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
      <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border bg-card px-4 py-3 text-sm shadow-md">
        <Led color="#ff2828" label="Review: act first" />
        <Led color="#ffe100" label="Watch: monitor" />
        <Led color="#22ff6e" label="Low: no action" />
        <li className="flex items-center gap-2 text-muted-foreground"><span className="size-2 rounded-full bg-slate-400" /> Sender</li>
        <li className="flex items-center gap-2 text-muted-foreground"><span className="size-3 rounded-sm border border-slate-500 bg-slate-200" /> Branch</li>
        <li className="text-muted-foreground">Bigger light = more claims. Click a light to open the case.</li>
      </ul>
      <NetworkGraph nodes={graph.nodes} links={graph.links} days={days} />
      <CaseDrawer detail={detail} canDecide={staff.role !== 'hq'} rawIds={detail && staff.role !== 'hq' ? demoRawIds() : {}} />
    </div>
  );
}
