import type { Cluster, Tier, Transaction } from './types';

export interface LabelResult {
  label: string;
  tier: Tier;
  score: number;
  detected: boolean;
}

/**
 * Compare detection output with ground-truth labels. Each label gets the
 * highest-scoring cluster among those holding its receivers. Results screen and tests only.
 */
export function evaluate(clusters: Cluster[], txns: Transaction[], labels: Record<string, string>): LabelResult[] {
  const clusterOf = new Map(clusters.flatMap((c) => c.receiverTokens.map((t) => [t, c] as const)));
  const results = new Map<string, LabelResult>();

  for (const t of txns) {
    const label = labels[t.id];
    const cluster = clusterOf.get(t.receiverToken);
    if (!label || label === 'noise' || !cluster) continue;
    const current = results.get(label);
    if (!current || cluster.score > current.score)
      results.set(label, { label, tier: cluster.tier, score: cluster.score, detected: cluster.tier !== 'Low' });
  }
  return [...results.values()].sort((a, b) => a.label.localeCompare(b.label));
}
