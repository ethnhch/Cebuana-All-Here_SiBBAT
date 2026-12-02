'use client';

import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BASE_PATH } from '@/lib/paths';

interface Summary {
  observed: string;
  why_it_matches: string;
  next_step: string;
  source: 'cache' | 'llm' | 'template';
  state: 'draft' | 'approved' | 'template';
  mode: 'live' | 'cache' | 'off';
}

/** null means the request failed. The route itself already falls back to the template on AI failures. */
async function fetchSummary(clusterId: string, regenerate = false): Promise<Summary | null> {
  try {
    const res = await fetch(`${BASE_PATH}/api/ai/summary`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ clusterId, regenerate }),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

export function AiSummary({ clusterId }: { clusterId: string }) {
  // undefined while loading, null on failure.
  const [summary, setSummary] = useState<Summary | null | undefined>(undefined);

  useEffect(() => {
    let current = true;
    fetchSummary(clusterId).then((s) => current && setSummary(s));
    return () => { current = false; };
  }, [clusterId]);

  async function regenerate() {
    setSummary(undefined);
    setSummary(await fetchSummary(clusterId, true));
  }

  if (summary === undefined) return <div className="h-24 animate-pulse rounded-md bg-muted" aria-label="Loading summary" />;
  if (summary === null) return <p className="text-sm text-muted-foreground">Summary unavailable. Use the rule breakdown above.</p>;

  const aiWritten = summary.source !== 'template';
  return (
    <div className="space-y-2 rounded-md border bg-muted/40 p-3 text-sm">
      <div className="flex items-center gap-2">
        <Badge variant="outline">{aiWritten ? `AI-drafted · advisory · ${summary.state}` : 'Template · advisory'}</Badge>
        {summary.mode === 'live' && <Button size="xs" variant="ghost" onClick={regenerate}>Regenerate</Button>}
      </div>
      <p>{summary.observed}</p>
      <p>{summary.why_it_matches}</p>
      <p className="font-medium">{summary.next_step}</p>
    </div>
  );
}
