import 'server-only';
import type { CaseStatus, TellerAction } from '../cases';
import type { DashboardCluster } from '../detect/dashboard';
import type { GraphCluster } from '../detect/graph';
import type { ClusterStats, RuleHit, Tier, Transaction } from '../detect/types';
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
  senders: number | null;
  txns: number | null;
  totalAmount: number | null;
  receiverCount: number;
  ruleCount: number;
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
    .select('id, tier, score, status, escalated, human_flagged, receiver_tokens, stats, updated_at, rule_hits(points, reason)')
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
    senders: statsOf(c.stats).senders ?? null,
    txns: statsOf(c.stats).txns ?? null,
    totalAmount: statsOf(c.stats).totalAmount ?? null,
    receiverCount: c.receiver_tokens.length,
    ruleCount: c.rule_hits.length,
  }));
}

export async function getDashboardData(): Promise<{ clusters: DashboardCluster[]; txns: Transaction[]; holds: number }> {
  const db = await createUserClient();
  const [{ txns }, clusters, holds] = await Promise.all([
    getNetworkData(),
    db.from('clusters').select('id, receiver_tokens, tier, status, fraud_type, peso_loss'),
    db.from('counter_actions').select('id', { count: 'exact', head: true }).eq('action', 'Hold'),
  ]);
  if (clusters.error) throw clusters.error;

  return {
    txns,
    holds: holds.count ?? 0,
    clusters: clusters.data.map((c) => ({
      id: c.id, receiverTokens: c.receiver_tokens, tier: c.tier, status: c.status,
      fraudType: c.fraud_type, pesoLoss: c.peso_loss === null ? null : Number(c.peso_loss),
    })),
  };
}

/** Admin only: ground truth is hidden from every other role by RLS. Tier comes from the rules alone. */
export async function getResultsData() {
  const db = await createUserClient();
  const [{ txns }, clusters, truth] = await Promise.all([
    getNetworkData(),
    db.from('clusters').select('id, receiver_tokens, base_score'),
    db.from('ground_truth').select('transaction_id, label').range(0, 9_999),
  ]);
  if (clusters.error) throw clusters.error;
  if (truth.error) throw truth.error;

  return {
    txns,
    clusters: clusters.data.map((c) => ({ id: c.id, receiverTokens: c.receiver_tokens, score: c.base_score })),
    labels: Object.fromEntries(truth.data.map((r) => [r.transaction_id, r.label])),
  };
}

/** Everything the network graph needs. Tokens only, no raw IDs. */
export async function getNetworkData(): Promise<{ txns: Transaction[]; clusters: GraphCluster[] }> {
  const db = await createUserClient();
  const [txns, clusters] = await Promise.all([
    db.from('transactions').select('id, ts, sender_token, receiver_token, claim_branch_id, amount, minutes_to_claim').range(0, 9_999),
    db.from('clusters').select('id, receiver_tokens, tier, score'),
  ]);
  if (txns.error) throw txns.error;
  if (clusters.error) throw clusters.error;

  return {
    txns: txns.data.map((t) => ({
      id: t.id, ts: t.ts, senderToken: t.sender_token, receiverToken: t.receiver_token,
      claimBranchId: t.claim_branch_id, amount: Number(t.amount), minutesToClaim: t.minutes_to_claim,
    })),
    clusters: clusters.data.map((c) => ({ id: c.id, receiverTokens: c.receiver_tokens, tier: c.tier, score: c.score })),
  };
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
