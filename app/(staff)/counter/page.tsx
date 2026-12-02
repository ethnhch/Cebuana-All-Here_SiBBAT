import { CounterCheck } from '@/components/counter-check';
import { requireRole } from '@/lib/auth';

export default async function CounterPage() {
  await requireRole('teller', 'admin');

  return (
    <div className="space-y-4">
      <h1 className="text-center text-xl font-semibold">Counter Check</h1>
      <CounterCheck />
      <p className="text-center text-xs text-muted-foreground">
        Advice only. You decide. The ID you type is not stored.
      </p>
    </div>
  );
}
