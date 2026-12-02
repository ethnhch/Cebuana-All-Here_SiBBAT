import type { SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_CONFIG, detect, type DetectConfig, type Transaction } from '../detect';

interface TransactionRow {
  id: string;
  ts: string;
  sender_token: string;
  receiver_token: string;
  claim_branch_id: string;
  amount: number;
  minutes_to_claim: number;
}

export const toRow = (t: Transaction): TransactionRow => ({
  id: t.id,
  ts: t.ts,
  sender_token: t.senderToken,
  receiver_token: t.receiverToken,
  claim_branch_id: t.claimBranchId,
  amount: t.amount,
  minutes_to_claim: t.minutesToClaim,
});

const fromRow = (r: TransactionRow): Transaction => ({
  id: r.id,
  ts: r.ts,
  senderToken: r.sender_token,
  receiverToken: r.receiver_token,
  claimBranchId: r.claim_branch_id,
  amount: Number(r.amount),
  minutesToClaim: r.minutes_to_claim,
});

/** Config table rows override the TypeScript defaults, key by key. */
export async function loadConfig(db: SupabaseClient): Promise<DetectConfig> {
  const { data, error } = await db.from('config').select('key, value');
  if (error) throw error;
  const overrides = Object.fromEntries(data.map((row) => [row.key, row.value]));
  return Object.fromEntries(
    Object.entries(DEFAULT_CONFIG).map(([key, value]) => [key, { ...value, ...overrides[key] }]),
  ) as DetectConfig;
}

async function loadTransactions(db: SupabaseClient): Promise<Transaction[]> {
  const { data, error } = await db.from('transactions').select('*').order('ts').range(0, 9_999);
  if (error) throw error;
  return data.map(fromRow);
}

/** Read claims, run the pure detector, write results atomically. Needs a service-role client. */
export async function runDetection(db: SupabaseClient, runBy: string | null = null) {
  const started = performance.now();
  const [txns, cfg] = await Promise.all([loadTransactions(db), loadConfig(db)]);
  const clusters = detect(txns, cfg);

  const { error } = await db.rpc('apply_detection', { results: clusters, run_by: runBy });
  if (error) throw error;

  return {
    transactions: txns.length,
    clusters: clusters.length,
    flagged: clusters.filter((c) => c.tier !== 'Low').length,
    ms: Math.round(performance.now() - started),
  };
}
