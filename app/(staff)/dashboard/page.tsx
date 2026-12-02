import { DashboardCharts } from '@/components/dashboard-charts';
import { LiveRefresh } from '@/components/live-refresh';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireRole } from '@/lib/auth';
import { computeDashboard } from '@/lib/detect/dashboard';
import { getDashboardData } from '@/lib/supabase/queries';

export default async function DashboardPage() {
  await requireRole('hq', 'admin');
  const { clusters, txns, holds } = await getDashboardData();
  const d = computeDashboard(clusters, txns, holds);

  const kpis = [
    { title: 'Flagged clusters', value: d.flagged },
    { title: 'Confirmed cases', value: d.confirmed },
    { title: 'Pesos lost (confirmed)', value: `₱${d.pesosLost.toLocaleString('en-PH')}` },
    { title: 'Holds at the counter', value: d.counterHolds },
    { title: 'Avg time to link (hours)', value: d.timeToLinkHours ?? '—' },
    { title: 'False-flag rate', value: d.falseFlagRate === null ? '—' : `${Math.round(d.falseFlagRate * 100)}%` },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-semibold">HQ dashboard</h1>
        <LiveRefresh />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map((k) => (
          <Card key={k.title}>
            <CardHeader><CardTitle className="text-xs font-normal text-muted-foreground">{k.title}</CardTitle></CardHeader>
            <CardContent className="text-2xl font-semibold">{k.value}</CardContent>
          </Card>
        ))}
      </div>
      <DashboardCharts data={d} />
      <p className="text-xs text-muted-foreground">
        Synthetic data. Time to link: hours from a flagged cluster&apos;s first claim to its first claim at another branch.
        False-flag rate: share of reviewed clusters that investigators cleared.
      </p>
    </div>
  );
}
