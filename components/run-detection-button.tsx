'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { BASE_PATH } from '@/lib/paths';

export function RunDetectionButton() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function run() {
    setPending(true);
    setMessage(null);
    try {
      const res = await fetch(`${BASE_PATH}/api/detect/run`, { method: 'POST' });
      const body = await res.json();
      setMessage(res.ok ? `${body.flagged} of ${body.clusters} clusters flagged in ${body.ms} ms` : body.error);
      router.refresh();
    } catch {
      setMessage('Detection run failed');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={run} disabled={pending}>
        {pending ? 'Running…' : 'Run detection'}
      </Button>
      {message && <span className="text-xs text-muted-foreground">{message}</span>}
    </div>
  );
}
