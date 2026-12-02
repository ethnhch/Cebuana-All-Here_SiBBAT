import type { QueueRow } from './supabase/queries';

export interface QueueFilters {
  tier: string;
  status: string;
  branch: string;
}

export const ALL = 'all';
export const OPEN = 'open';

export function filterQueue(rows: QueueRow[], f: QueueFilters): QueueRow[] {
  return rows.filter((r) =>
    (f.tier === ALL || r.tier === f.tier) &&
    (f.status === ALL || (f.status === OPEN ? r.status === null : r.status === f.status)) &&
    (f.branch === ALL || r.branchIds.includes(f.branch)));
}

export const branchesIn = (rows: QueueRow[]) => [...new Set(rows.flatMap((r) => r.branchIds))].sort();
