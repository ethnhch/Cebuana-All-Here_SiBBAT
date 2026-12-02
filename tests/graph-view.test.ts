import { describe, expect, it } from 'vitest';
import { detect } from '@/lib/detect';
import { buildGraph } from '@/lib/detect/graph';
import { filterGraph, nodeDetails, searchClusters } from '@/lib/detect/graph-view';
import { generateSeed } from '@/supabase/seed/generate';

const seed = generateSeed('test-only-key');
const clusters = detect(seed.transactions);
const g = buildGraph(seed.transactions, clusters, 30);
const top = clusters[0];
const ALL = { tiers: ['Review', 'Watch', 'Low'] as const, focus: null };

describe('network filter', () => {
  it('keeps everything when all tiers are on', () => {
    const v = filterGraph(g, { ...ALL, tiers: [...ALL.tiers] });
    expect(v.nodes).toHaveLength(g.nodes.length);
    expect(v.links).toHaveLength(g.links.length);
  });
  it('hides Low clusters and the senders only they had', () => {
    const v = filterGraph(g, { tiers: ['Review', 'Watch'], focus: null });
    expect(v.nodes.some((n) => n.kind === 'cluster' && n.tier === 'Low')).toBe(false);
    expect(v.nodes.length).toBeLessThan(g.nodes.length);
    const ids = new Set(v.nodes.map((n) => n.id));
    for (const l of v.links) expect(ids.has(l.source) && ids.has(l.target)).toBe(true);
  });
  it('focus shows one cluster with its senders and branches', () => {
    const v = filterGraph(g, { ...ALL, tiers: [...ALL.tiers], focus: top.id });
    expect(v.nodes.filter((n) => n.kind === 'cluster').map((n) => n.id)).toEqual([top.id]);
    expect(v.nodes.filter((n) => n.kind === 'branch')).toHaveLength(top.stats.branches);
  });
  it('works after the graph library swaps link ends for node objects', () => {
    const byId = new Map(g.nodes.map((n) => [n.id, n]));
    const mutated = { nodes: g.nodes, links: g.links.map((l) => ({ ...l, source: byId.get(l.source)!, target: byId.get(l.target)! })) };
    expect(filterGraph(mutated, { ...ALL, tiers: [...ALL.tiers], focus: top.id }).links.every((l) => typeof l.source === 'string')).toBe(true);
    expect(nodeDetails(mutated, top.id)?.branches).toEqual(nodeDetails(g, top.id)?.branches);
  });
});

describe('node details', () => {
  it('describes a cluster', () => {
    const d = nodeDetails(g, top.id)!;
    expect(d.senders).toBe(top.stats.senders);
    expect(d.branches).toEqual([...top.stats.branchIds].sort());
  });
  it('lists the clusters a branch and a sender are linked to', () => {
    const branch = nodeDetails(g, `b:${top.stats.branchIds[0]}`)!;
    expect(branch.clusters.map((c) => c.id)).toContain(top.id);
    const sender = nodeDetails(g, `s:${seed.transactions.find((t) => top.receiverTokens.includes(t.receiverToken))!.senderToken}`)!;
    expect(sender.clusters.map((c) => c.id)).toContain(top.id);
    expect(sender.transfers).toBeGreaterThan(0);
  });
});

describe('cluster search', () => {
  it('finds by cluster ID, ignoring case', () => {
    expect(searchClusters(g, top.id.toLowerCase())[0].id).toBe(top.id);
  });
  it('finds by receiver ID, ignoring dashes and spaces', () => {
    const hits = searchClusters(g, 'umid 6486', { [top.id]: ['UMID-6486-1526842'] });
    expect(hits.map((c) => c.id)).toEqual([top.id]);
  });
  it('returns nothing for an empty query', () => expect(searchClusters(g, '  ')).toEqual([]));
});
