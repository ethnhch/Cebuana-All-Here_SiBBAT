import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, detect, normalizeId, tokenize, type Transaction } from '@/lib/detect';
import { mergeReceivers } from '@/lib/detect/cluster';
import { evaluate } from '@/lib/detect/evaluate';
import { generateSeed } from '@/supabase/seed/generate';

const KEY = 'test-only-key';
const seed = generateSeed(KEY);
const clusters = detect(seed.transactions);
const byLabel = Object.fromEntries(evaluate(clusters, seed.transactions, seed.labels).map((r) => [r.label, r]));

describe('normalize and tokenize', () => {
  it('treats messy captures of the same ID as one token', () => {
    expect(normalizeId(' umid-1234 5678-9 ')).toBe('UMID123456789');
    expect(tokenize('umid 1234-56789', KEY)).toBe(tokenize('UMID-1234-56789', KEY));
  });

  it('gives different tokens for different keys', () => {
    expect(tokenize('UMID-1', KEY)).not.toBe(tokenize('UMID-1', 'other-key'));
  });
});

describe('seed data', () => {
  it('is identical on every run (AC1)', () => {
    expect(generateSeed(KEY)).toEqual(seed);
  });

  it('has about 450 transactions across 4 branches', () => {
    expect(seed.transactions.length).toBeGreaterThan(420);
    expect(seed.transactions.length).toBeLessThan(480);
    expect(new Set(seed.transactions.map((t) => t.claimBranchId)).size).toBe(4);
  });
});

describe('detection', () => {
  it('finishes in under 5 seconds (AC2)', () => {
    const started = performance.now();
    detect(seed.transactions);
    expect(performance.now() - started).toBeLessThan(5000);
  });

  it('flags every planted pattern (AC3)', () => {
    for (const label of ['P1', 'P2', 'P4', 'P5']) expect(byLabel[label].tier, label).not.toBe('Low');
    expect(byLabel.P1.tier).toBe('Review');
  });

  it('keeps every decoy Low (AC4)', () => {
    for (const label of ['D1', 'D2', 'D3']) expect(byLabel[label].tier, label).toBe('Low');
  });

  it('misses M1, as documented (AC5)', () => {
    expect(byLabel.M1.detected).toBe(false);
  });

  it('explains every non-Low cluster (AC6)', () => {
    for (const c of clusters.filter((c) => c.tier !== 'Low')) {
      expect(c.hits.length).toBeGreaterThan(0);
      for (const hit of c.hits) expect(hit.reason).not.toBe('');
    }
  });

  it('never puts an unplanted receiver at Review', () => {
    const planted = new Set(seed.demoReceivers.filter((r) => r.label.startsWith('P')).map((r) => r.token));
    const unplanted = clusters.filter((c) => !c.receiverTokens.some((t) => planted.has(t)));
    for (const c of unplanted) expect(c.tier, c.id).not.toBe('Review');
  });

  it('merges the three rotated IDs into one cluster', () => {
    const p4 = seed.demoReceivers.filter((r) => r.label === 'P4').map((r) => r.token).sort();
    const cluster = clusters.find((c) => c.receiverTokens.includes(p4[0]))!;
    expect(cluster.receiverTokens).toEqual(p4);
    expect(cluster.hits.map((h) => h.rule)).toContain('R5');
  });

  it('gives the same cluster IDs on rerun', () => {
    expect(detect(seed.transactions).map((c) => c.id)).toEqual(clusters.map((c) => c.id));
  });
});

describe('cluster merge', () => {
  const txn = (sender: string, receiver: string): Transaction => ({
    id: `${sender}-${receiver}`, ts: '2026-11-01T00:00:00Z', senderToken: sender,
    receiverToken: receiver, claimBranchId: 'MKT', amount: 1000, minutesToClaim: 60,
  });

  it('merges receivers sharing two one-time senders', () => {
    const groups = mergeReceivers([txn('s1', 'A'), txn('s1', 'B'), txn('s2', 'A'), txn('s2', 'B')], DEFAULT_CONFIG.merge);
    expect(groups).toEqual([['A', 'B']]);
  });

  it('never merges through repeat senders', () => {
    const family = ['A', 'B', 'A', 'B', 'A'].flatMap((r) => [txn('mom', r), txn('dad', r)]);
    expect(mergeReceivers(family, DEFAULT_CONFIG.merge)).toHaveLength(2);
  });
});
