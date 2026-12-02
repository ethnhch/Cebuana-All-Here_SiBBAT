import 'server-only';
import { z } from 'zod';
import { buildSummaryInput } from '@/lib/ai/input';
import { llmMode } from '@/lib/ai/llm';
import { summarize } from '@/lib/ai/summary';
import { createAdminClient } from '@/lib/supabase/admin';
import { createUserClient } from '@/lib/supabase/server';

const Body = z.object({ clusterId: z.string().min(1), regenerate: z.boolean().optional() }).strict();

/** Returns an advisory summary for a cluster. Investigators and admins only. */
export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: 'Invalid request' }, { status: 400 });

  const user = await createUserClient();
  const { data: auth } = await user.auth.getUser();
  if (!auth.user) return Response.json({ error: 'Sign in required' }, { status: 401 });
  const { data: profile } = await user.from('profiles').select('role').eq('user_id', auth.user.id).single();
  if (profile?.role !== 'investigator' && profile?.role !== 'admin') {
    return Response.json({ error: 'Not allowed' }, { status: 403 });
  }

  // Role is checked above. The service-role client is needed to write ai_summaries and ai_calls.
  const db = createAdminClient();
  const { clusterId, regenerate } = body.data;
  const [{ data: cluster }, { data: hits }, { count }] = await Promise.all([
    db.from('clusters').select('tier, score, stats').eq('id', clusterId).maybeSingle(),
    db.from('rule_hits').select('rule, points, reason').eq('cluster_id', clusterId).order('id'),
    db.from('counter_actions').select('id', { count: 'exact', head: true }).eq('cluster_id', clusterId).in('action', ['Escalate', 'Hold']),
  ]);
  if (!cluster) return Response.json({ error: 'Cluster not found' }, { status: 404 });

  // stats is jsonb; buildSummaryInput copies only allow-listed keys and validates them.
  const stats = (cluster.stats ?? {}) as Record<string, unknown>;
  const input = buildSummaryInput({ ...cluster, stats, hits: hits ?? [] }, count ?? 0);
  const result = await summarize(input, {
    force: regenerate === true,
    async findCached(inputHash) {
      const { data } = await db.from('ai_summaries').select('observed, why_it_matches, next_step, state')
        .eq('cluster_id', clusterId).eq('input_hash', inputHash).maybeSingle();
      return data as never;
    },
    async save(inputHash, model, out) {
      await db.from('ai_summaries').upsert(
        { cluster_id: clusterId, input_hash: inputHash, model, ...out, state: 'draft' },
        { onConflict: 'cluster_id,input_hash' });
    },
    async logCall(c) {
      await db.from('ai_calls').insert({
        kind: 'summary', model: c.model, latency_ms: c.latencyMs, input_hash: c.inputHash, ok: c.ok, fallback_used: c.fallbackUsed,
      });
    },
  });
  return Response.json({ ...result, mode: llmMode() });
}
