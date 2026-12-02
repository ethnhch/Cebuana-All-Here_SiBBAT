import type { Cluster, Tier, Transaction } from './types';

type Scored = Pick<Cluster, 'receiverTokens' | 'tier' | 'score'>;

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
export function evaluate(clusters: Scored[], txns: Transaction[], labels: Record<string, string>): LabelResult[] {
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

export interface Scorecard {
  results: LabelResult[];
  planted: { caught: number; total: number };
  decoys: { flagged: number; total: number };
  background: { flagged: number; total: number };
}

/** Headline numbers for the Results screen. These test the rules on planted data; they are not accuracy claims. */
export function scorecard(clusters: Scored[], txns: Transaction[], labels: Record<string, string>): Scorecard {
  const results = evaluate(clusters, txns, labels);
  const of = (prefix: string) => results.filter((r) => r.label.startsWith(prefix));

  const labelled = new Set(txns.filter((t) => labels[t.id] && labels[t.id] !== 'noise').map((t) => t.receiverToken));
  const background = clusters.filter((c) => !c.receiverTokens.some((t) => labelled.has(t)));

  return {
    results,
    planted: { caught: of('P').filter((r) => r.detected).length, total: of('P').length },
    decoys: { flagged: of('D').filter((r) => r.detected).length, total: of('D').length },
    background: { flagged: background.filter((c) => c.tier !== 'Low').length, total: background.length },
  };
}
