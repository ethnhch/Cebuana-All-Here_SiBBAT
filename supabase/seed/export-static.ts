// Writes public/demo/seed-results.json for DEMO_OFFLINE mode. No database needed.
// Run: npx tsx supabase/seed/export-static.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { detect } from '../../lib/detect';
import { evaluate } from '../../lib/detect/evaluate';
import { BRANCHES, generateSeed } from './generate';

// Tokens in this file are derived from a throwaway key and carry no real data.
const seed = generateSeed('demo-offline-static-key');
const clusters = detect(seed.transactions);
const out = {
  generatedFrom: 'SEED=42, synthetic data',
  branches: BRANCHES,
  clusters: clusters
    .filter((c) => c.tier !== 'Low')
    .sort((a, b) => b.score - a.score)
    .map((c) => ({ id: c.id, tier: c.tier, score: c.score, hits: c.hits, stats: c.stats })),
  results: evaluate(clusters, seed.transactions, seed.labels),
};
mkdirSync('public/demo', { recursive: true });
writeFileSync('public/demo/seed-results.json', JSON.stringify(out, null, 2) + '\n');
console.log(`wrote ${out.clusters.length} flagged clusters, ${out.results.length} labelled results`);
