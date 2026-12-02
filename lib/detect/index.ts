import { clusterId, countBy, mergeReceivers } from './cluster';
import { DEFAULT_CONFIG, type DetectConfig } from './config';
import { applyRules, claimedAt, sentAt } from './rules';
import { scoreOf, tierOf } from './score';
import type { Cluster, Transaction } from './types';

export * from './types';
export { DEFAULT_CONFIG, type DetectConfig } from './config';
export { normalizeId, tokenize } from './normalize';

/**
 * Full detection pass: merge receivers into clusters, run R1-R5 on each,
 * score and tier. Pure and deterministic, so reruns replace results cleanly.
 */
export function detect(txns: Transaction[], cfg: DetectConfig = DEFAULT_CONFIG): Cluster[] {
  const groups = mergeReceivers(txns, cfg.merge);
  const groupOf = new Map(groups.flatMap((tokens, i) => tokens.map((t) => [t, i] as const)));

  const sendCount = countBy(txns, (t) => t.senderToken);
  const groupsBySender = new Map<string, Set<number>>();
  const txnsByGroup = groups.map((): Transaction[] => []);
  for (const t of txns) {
    const g = groupOf.get(t.receiverToken)!;
    txnsByGroup[g].push(t);
    groupsBySender.set(t.senderToken, (groupsBySender.get(t.senderToken) ?? new Set()).add(g));
  }

  // One-time: few sends overall, and none of them outside this cluster.
  const isOneTime = (sender: string) =>
    sendCount.get(sender)! <= cfg.merge.oneTimeMaxTxns && groupsBySender.get(sender)!.size === 1;

  return groups
    .map((receiverTokens, g) => {
      const own = txnsByGroup[g];
      const hits = applyRules({ txns: own, receiverTokens, isOneTime, cfg });
      const score = scoreOf(hits);
      return { id: clusterId(receiverTokens), receiverTokens, score, tier: tierOf(score, cfg.tiers), hits, stats: statsOf(own) };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

function statsOf(txns: Transaction[]): Cluster['stats'] {
  const first = Math.min(...txns.map(sentAt));
  const last = Math.max(...txns.map(claimedAt));
  const branchIds = [...new Set(txns.map((t) => t.claimBranchId))].sort();
  return {
    senders: new Set(txns.map((t) => t.senderToken)).size,
    branches: branchIds.length,
    txns: txns.length,
    windowHours: Math.round((last - first) / 3_600_000),
    totalAmount: txns.reduce((sum, t) => sum + t.amount, 0),
    branchIds,
    lastActivity: new Date(last).toISOString(),
  };
}
