'use client';

import { useActionState } from 'react';
import { decide } from '@/app/(staff)/queue/actions';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CASE_STATUSES, FRAUD_TYPES } from '@/lib/cases';
import type { CaseDetail } from '@/lib/supabase/queries';

const selectClass = 'h-9 w-full rounded-md border bg-background px-2 text-sm';

export function DecisionForm({ detail }: { detail: CaseDetail }) {
  const [state, action, pending] = useActionState(decide, null);

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="clusterId" value={detail.id} />
      {/* Peso loss is no longer entered here. Keep the stored value so saving a decision does not overwrite it. */}
      <input type="hidden" name="pesoLoss" value={detail.pesoLoss ?? 0} />
      <div className="space-y-1">
        <Label htmlFor="status">Status</Label>
        <select id="status" name="status" defaultValue={detail.status ?? 'Monitor'} className={selectClass}>
          {CASE_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="fraudType">Fraud type</Label>
        <select id="fraudType" name="fraudType" defaultValue={detail.fraudType ?? ''} className={selectClass}>
          <option value="">Not set</option>
          {FRAUD_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="note">Note</Label>
        <Textarea id="note" name="note" maxLength={1000} rows={2} />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save decision'}</Button>
        {state && <p role="status" className={state.ok ? 'text-sm text-emerald-700' : 'text-sm text-destructive'}>{state.message}</p>}
      </div>
    </form>
  );
}
