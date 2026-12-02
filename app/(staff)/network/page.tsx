import Link from 'next/link';
import { CaseDrawer } from '@/components/case-drawer';
import { NetworkGraph } from '@/components/network-graph';
import { requireRole } from '@/lib/auth';
import { buildGraph } from '@/lib/detect/graph';
import { getCase, getNetworkData } from '@/lib/supabase/queries';

const WINDOWS = [7, 30];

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
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-xl font-semibold">Network</h1>
        <div className="flex gap-2 text-sm">
          {WINDOWS.map((d) => (
            <Link
              key={d}
              href={`?days=${d}`}
              className={`rounded-lg border px-3 py-1.5 font-medium transition-all ${
                d === days
                  ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                  : 'border-primary/15 bg-white/70 text-muted-foreground backdrop-blur-md hover:bg-primary/8 hover:text-primary'
              }`}
            >
              Last {d} days
            </Link>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Grey dots: senders · circles: receiver clusters (green Low, amber Watch, red Review) · squares: branches. Click a circle to open the case.
        </p>
      </div>
      <NetworkGraph nodes={graph.nodes} links={graph.links} days={days} />
      <CaseDrawer detail={detail} canDecide={staff.role !== 'hq'} />
    </div>
  );
}
