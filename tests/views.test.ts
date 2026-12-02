import { describe, expect, it } from 'vitest';
import { detect } from '@/lib/detect';
import { computeDashboard } from '@/lib/detect/dashboard';
import { scorecard } from '@/lib/detect/evaluate';
import { caseMarkdown } from '@/lib/detect/export';
import { buildGraph } from '@/lib/detect/graph';
import { summarize } from '@/lib/detect/summary';
import { generateSeed } from '@/supabase/seed/generate';

const seed = generateSeed('test-only-key');
const clusters = detect(seed.transactions);
const top = clusters[0];

describe('predefined summary', () => {
  it('repeats every rule reason and never accuses', () => {
    const s = summarize(top);
    for (const h of top.hits) expect(s.observed).toContain(h.reason);
    expect(`${s.observed} ${s.whyItMatches} ${s.nextStep}`).not.toMatch(/fraudster|criminal|guilty|scammer/i);
    expect(s.whyItMatches).toContain('lead, not a verdict');
  });

  it('explains staff-flagged clusters with no rule hits', () => {
    expect(summarize({ score: 15, tier: 'Low', hits: [], escalations: 1 }).observed).toContain('escalated or held it 1 time');
  });
});

describe('case export', () => {
  it('includes reasons but no receiver tokens', () => {
    const md = caseMarkdown({
      ...top, status: 'Confirmed', fraudType: 'Money mule collection', pesoLoss: 42000,
      branchIds: top.stats.branchIds, claims: [{ ts: '2026-11-25T00:00:00Z', branch: 'MKT', amount: 5000 }], actions: [],
    }, new Date('2026-12-01T00:00:00Z'));
    expect(md).toContain(top.hits[0].reason);
    expect(md).toContain('PHP 42,000');
    for (const token of top.receiverTokens) expect(md).not.toContain(token);
  });
});

describe('network graph', () => {
  it('links senders to clusters to branches, and narrows with the window', () => {
    const month = buildGraph(seed.transactions, clusters, 30);
    const week = buildGraph(seed.transactions, clusters, 7);
    expect(month.nodes.filter((n) => n.kind === 'branch')).toHaveLength(4);
    expect(month.nodes.filter((n) => n.kind === 'cluster')).toHaveLength(clusters.length);
    expect(week.nodes.length).toBeLessThan(month.nodes.length);
    expect(month.nodes.find((n) => n.id === top.id)).toMatchObject({ kind: 'cluster', tier: 'Review' });
  });
});

describe('dashboard', () => {
  it('counts flags, confirmed loss and branch exposure', () => {
    const rows = clusters.map((c, i) => ({
      id: c.id, receiverTokens: c.receiverTokens, tier: c.tier,
      status: i === 0 ? ('Confirmed' as const) : i === 1 ? ('Cleared' as const) : null,
      fraudType: i === 0 ? 'Money mule collection' : null, pesoLoss: i === 0 ? 42000 : null,
    }));
    const d = computeDashboard(rows, seed.transactions, 2);
    expect(d.flagged).toBe(clusters.filter((c) => c.tier !== 'Low').length);
    expect(d.pesosLost).toBe(42000);
    expect(d.falseFlagRate).toBe(0.5);
    expect(d.branchExposure.map((b) => b.branch)).toEqual(['CEB', 'DVO', 'MKT', 'QC']);
    expect(d.weekly.reduce((sum, w) => sum + w.allClaims, 0)).toBe(seed.transactions.length);
  });
});

describe('results scorecard', () => {
  it('reports planted caught, decoys clean and the known miss', () => {
    const card = scorecard(clusters, seed.transactions, seed.labels);
    expect(card.planted).toEqual({ caught: 4, total: 4 });
    expect(card.decoys).toEqual({ flagged: 0, total: 3 });
    expect(card.results.find((r) => r.label === 'M1')?.detected).toBe(false);
    expect(card.background.flagged).toBe(1);
  });
});
