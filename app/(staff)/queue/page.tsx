import { CaseDrawer } from '@/components/case-drawer';
import { LiveRefresh } from '@/components/live-refresh';
import { QueueTable } from '@/components/queue-table';
import { RunDetectionButton } from '@/components/run-detection-button';
import { requireRole } from '@/lib/auth';
import { demoRawIds } from '@/lib/demo-ids';
import { getCase, getQueue } from '@/lib/supabase/queries';

export default async function QueuePage({ searchParams }: PageProps<'/queue'>) {
  const staff = await requireRole('investigator', 'admin');
  const { case: caseId } = await searchParams;
  const [rows, detail] = await Promise.all([
    getQueue(),
    typeof caseId === 'string' ? getCase(caseId) : null,
  ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Investigator queue</h1>
        <LiveRefresh />
        {staff.role === 'admin' && <RunDetectionButton />}
      </div>
      <QueueTable rows={rows} />
      <CaseDrawer detail={detail} rawIds={detail ? demoRawIds() : {}} />
    </div>
  );
}
