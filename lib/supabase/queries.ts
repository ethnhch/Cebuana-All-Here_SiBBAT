import 'server-only';
import type { CaseStatus, TellerAction } from '../cases';
import type { ClusterStats, RuleHit, Tier } from '../detect/types';
import { createUserClient } from './server';

// jsonb and text columns come back loosely typed; these are the shapes we write.
const statsOf = (json: unknown) => (json ?? {}) as Partial<ClusterStats>;
const hitsOf = (rows: { rule: string; points: number; reason: string }[]) => rows as RuleHit[];

export interface QueueRow {
  id: string;
  tier: Tier;
  score: number;
  status: CaseStatus | null;
  escalated: boolean;
  humanFlagged: boolean;
  topReason: string | null;
  branchIds: string[];
  lastActivity: string | null;
}

export interface CaseDetail {
  id: string;
  tier: Tier;
  score: number;
  baseScore: number;
  boost: number;
  status: CaseStatus | null;
  fraudType: string | null;
  pesoLoss: number | null;
  receiverTokens: string[];
  stats: Partial<ClusterStats>;
  hits: RuleHit[];
  claims: { id: string; ts: string; branch: string; amount: number; minutesToClaim: number }[];
  actions: { action: TellerAction; note: string | null; branch: string | null; createdAt: string }[];
  reviews: { status: CaseStatus; fraudType: string | null; pesoLoss: number | null; note: string | null; createdAt: string }[];
}

const byPoints = (a: { points: number }, b: { points: number }) => b.points - a.points;

/** Watch and Review clusters plus anything a teller flagged, highest score first. RLS applies. */
export async function getQueue(): Promise<QueueRow[]> {
  const db = await createUserClient();
  const { data, error } = await db
    .from('clusters')
    .select('id, tier, score, status, escalated, human_flagged, stats, updated_at, rule_hits(points, reason)')
    .or('tier.in.(Watch,Review),human_flagged.eq.true,escalated.eq.true')
    .order('score', { ascending: false });
  if (error) throw error;

  return data.map((c) => ({
    id: c.id,
    tier: c.tier,
    score: c.score,
    status: c.status,
    escalated: c.escalated,
    humanFlagged: c.human_flagged,
    topReason: [...c.rule_hits].sort(byPoints)[0]?.reason ?? null,
    branchIds: statsOf(c.stats).branchIds ?? [],
    lastActivity: statsOf(c.stats).lastActivity ?? c.updated_at,
  }));
}

export async function getCase(id: string): Promise<CaseDetail | null> {
  const db = await createUserClient();
  const { data: c } = await db
    .from('clusters')
    .select('*, rule_hits(rule, points, reason), counter_actions(action, note, branch_id, created_at), case_reviews(status, fraud_type, peso_loss, note, created_at)')
    .eq('id', id)
    .maybeSingle();
  if (!c) return null;

  const { data: claims, error } = await db
    .from('transactions')
    .select('id, ts, claim_branch_id, amount, minutes_to_claim')
    .in('receiver_token', c.receiver_tokens)
    .order('ts');
  if (error) throw error;

  const newestFirst = (a: { created_at: string }, b: { created_at: string }) => b.created_at.localeCompare(a.created_at);

  return {
    id: c.id,
    tier: c.tier,
    score: c.score,
    baseScore: c.base_score,
    boost: c.boost,
    status: c.status,
    fraudType: c.fraud_type,
    pesoLoss: c.peso_loss === null ? null : Number(c.peso_loss),
    receiverTokens: c.receiver_tokens,
    stats: statsOf(c.stats),
    hits: hitsOf(c.rule_hits).sort(byPoints),
    claims: claims.map((t) => ({ id: t.id, ts: t.ts, branch: t.claim_branch_id, amount: Number(t.amount), minutesToClaim: t.minutes_to_claim })),
    actions: [...c.counter_actions].sort(newestFirst)
      .map((a) => ({ action: a.action, note: a.note, branch: a.branch_id, createdAt: a.created_at })),
    reviews: [...c.case_reviews].sort(newestFirst)
      .map((r) => ({ status: r.status, fraudType: r.fraud_type, pesoLoss: r.peso_loss === null ? null : Number(r.peso_loss), note: r.note, createdAt: r.created_at })),
  };
}
