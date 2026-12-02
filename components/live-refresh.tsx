'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase/client';

/**
 * Re-renders the page when clusters or teller actions change (FR-9).
 * Realtime applies RLS, so each role only hears about rows it may read.
 */
export function LiveRefresh() {
  const router = useRouter();
  const [live, setLive] = useState(false);

  useEffect(() => {
    const db = createBrowserSupabase();
    const channel = db
      .channel('queue')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'clusters' }, () => router.refresh())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'counter_actions' }, () => router.refresh())
      .subscribe((status) => setLive(status === 'SUBSCRIBED'));
    return () => void db.removeChannel(channel);
  }, [router]);

  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <span className={`size-2 rounded-full ${live ? 'bg-emerald-500' : 'bg-muted-foreground/40'}`} />
      {live ? 'Live' : 'Connecting…'}
    </span>
  );
}
