import type { Tier, Transaction } from './types';

export type GraphNode =
  | { id: string; kind: 'cluster'; tier: Tier; score: number; txns: number }
  | { id: string; kind: 'sender' }
  | { id: string; kind: 'branch'; label: string };

export interface GraphLink {
  source: string;
  target: string;
  amount: number;
}

export interface GraphCluster {
  id: string;
  receiverTokens: string[];
  tier: Tier;
  score: number;
}

const DAY = 86_400_000;

/**
 * Senders -> receiver clusters -> claim branches, for the last `days` of data.
 * The window ends at the newest claim, so the synthetic month always has something to show.
 */
export function buildGraph(txns: Transaction[], clusters: GraphCluster[], days: number) {
  const newest = Math.max(...txns.map((t) => Date.parse(t.ts)));
  const recent = txns.filter((t) => Date.parse(t.ts) >= newest - days * DAY);
  const clusterOf = new Map(clusters.flatMap((c) => c.receiverTokens.map((t) => [t, c] as const)));

  const nodes = new Map<string, GraphNode>();
  const links = new Map<string, GraphLink>();
  const addLink = (source: string, target: string, amount: number) => {
    const key = `${source}>${target}`;
    const link = links.get(key) ?? { source, target, amount: 0 };
    link.amount += amount;
    links.set(key, link);
  };

  for (const t of recent) {
    const c = clusterOf.get(t.receiverToken);
    if (!c) continue;
    const sender = `s:${t.senderToken}`;
    const branch = `b:${t.claimBranchId}`;

    const node = nodes.get(c.id);
    nodes.set(c.id, { id: c.id, kind: 'cluster', tier: c.tier, score: c.score, txns: (node?.kind === 'cluster' ? node.txns : 0) + 1 });
    nodes.set(sender, { id: sender, kind: 'sender' });
    nodes.set(branch, { id: branch, kind: 'branch', label: t.claimBranchId });
    addLink(sender, c.id, t.amount);
    addLink(c.id, branch, t.amount);
  }
  return { nodes: [...nodes.values()], links: [...links.values()] };
}
