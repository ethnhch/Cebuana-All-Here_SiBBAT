import type { GraphLink, GraphNode } from './graph';
import type { Tier } from './types';

export type ClusterNode = Extract<GraphNode, { kind: 'cluster' }>;
/** The graph library swaps link ends for node objects once it has loaded them. */
type End = string | { id?: string | number };
export interface ViewLink { source: End; target: End; amount: number }
export interface Graph { nodes: GraphNode[]; links: ViewLink[] }

export const idOf = (end: End): string => (typeof end === 'object' ? String(end.id) : end);

export interface ViewFilter {
  tiers: Tier[];
  /** When set, only this cluster and the senders and branches linked to it. */
  focus: string | null;
}

/**
 * Clusters of the chosen tiers (or only the focused one), plus the senders and branches linked to them.
 * Node objects are reused so the layout keeps their positions; links are fresh copies with plain ids.
 */
export function filterGraph(g: Graph, f: ViewFilter): { nodes: GraphNode[]; links: GraphLink[] } {
  const keep = new Set(
    g.nodes.filter((n) => n.kind === 'cluster' && (f.focus ? n.id === f.focus : f.tiers.includes(n.tier))).map((n) => n.id),
  );
  const links = g.links
    .map((l) => ({ source: idOf(l.source), target: idOf(l.target), amount: l.amount }))
    .filter((l) => keep.has(l.source) || keep.has(l.target));
  const used = new Set([...keep, ...links.flatMap((l) => [l.source, l.target])]);
  return { nodes: g.nodes.filter((n) => used.has(n.id)), links };
}

export interface NodeDetails {
  node: GraphNode;
  /** Clusters linked to this node, highest score first. Empty for a cluster itself. */
  clusters: ClusterNode[];
  branches: string[];
  senders: number;
  /** Pesos on the links touching this node. For a cluster, money received. */
  amount: number;
  transfers: number;
}

/** What to show when a node is clicked. */
export function nodeDetails(g: Graph, id: string): NodeDetails | null {
  const node = g.nodes.find((n) => n.id === id);
  if (!node) return null;
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  const ins = g.links.filter((l) => idOf(l.target) === id);
  const outs = g.links.filter((l) => idOf(l.source) === id);
  const clusterIds = node.kind === 'sender' ? outs.map((l) => idOf(l.target)) : node.kind === 'branch' ? ins.map((l) => idOf(l.source)) : [];
  const clusters = [...new Set(clusterIds)]
    .map((c) => byId.get(c))
    .filter((n): n is ClusterNode => n?.kind === 'cluster')
    .sort((a, b) => b.score - a.score);
  const branchLinks = node.kind === 'cluster' ? outs : [];
  const moneyLinks = node.kind === 'sender' ? outs : ins;
  return {
    node,
    clusters,
    branches: branchLinks.map((l) => idOf(l.target).replace(/^b:/, '')).sort(),
    senders: node.kind === 'cluster' ? ins.length : 0,
    amount: moneyLinks.reduce((sum, l) => sum + l.amount, 0),
    transfers: moneyLinks.length,
  };
}

const squash = (s: string) => s.replace(/[^a-z0-9]/gi, '').toUpperCase();

/**
 * Clusters whose ID, or one of whose demo receiver IDs, contains the query.
 * Ignores case, spaces and dashes, so "umid 6486" finds UMID-6486-1526842. Highest score first.
 */
export function searchClusters(g: Graph, query: string, receiverIds: Record<string, string[]> = {}, limit = 8): ClusterNode[] {
  const q = squash(query);
  if (!q) return [];
  return g.nodes
    .filter((n): n is ClusterNode => n.kind === 'cluster')
    .filter((n) => squash(n.id).includes(q) || (receiverIds[n.id] ?? []).some((r) => squash(r).includes(q)))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
