/**
 * AC9 against the live Supabase project. Skipped until .env.local is filled and `npm run seed` has run.
 */
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import demoIds from '@/supabase/seed/demo-ids.json';

try {
  process.loadEnvFile('.env.local');
} catch {
  // No local env: the suite below is skipped.
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
const password = process.env.DEMO_PASSWORD?.trim();

async function signIn(email: string) {
  const client = createClient(url!, key!, { auth: { persistSession: false } });
  const { error } = await client.auth.signInWithPassword({ email, password: password! });
  if (error) throw error;
  return client;
}

describe.skipIf(!url || !key || !password)('row level security (AC9)', { timeout: 15_000 }, () => {
  it('lets a teller read no clusters, transactions or rule hits', async () => {
    const teller = await signIn('teller@cebuana.demo');
    for (const table of ['clusters', 'transactions', 'rule_hits', 'ground_truth', 'counter_actions']) {
      const { data } = await teller.from(table).select('*').limit(1);
      expect(data ?? [], table).toEqual([]);
    }
  });

  it('lets a teller run Counter Check and get only tier, reasons and advice', async () => {
    const teller = await signIn('teller@cebuana.demo');
    const { data, error } = await teller.rpc('counter_check', { raw_id: 'UMID-0000-0000000' });
    expect(error).toBeNull();
    expect(Object.keys(data).sort()).toEqual(['advice', 'found', 'reasons', 'status', 'tier']);
  });

  it('tokenizes a messy ID the same way as the seed (SQL matches TypeScript)', async () => {
    const p1 = demoIds.find((d) => d.label === 'P1')!.rawId;
    const teller = await signIn('teller@cebuana.demo');
    const { data } = await teller.rpc('counter_check', { raw_id: ` ${p1.toLowerCase().replaceAll('-', ' ')} ` });
    expect(data).toMatchObject({ found: true, tier: 'Review' });
    expect(data.reasons).toHaveLength(2);
  });

  it('blocks anonymous calls to counter_check', async () => {
    const anon = createClient(url!, key!, { auth: { persistSession: false } });
    const { error } = await anon.rpc('counter_check', { raw_id: 'UMID-0000-0000000' });
    expect(error).not.toBeNull();
  });

  it('lets an investigator read clusters but not ground truth', async () => {
    const investigator = await signIn('investigator@cebuana.demo');
    const clusters = await investigator.from('clusters').select('id').limit(1);
    const truth = await investigator.from('ground_truth').select('*').limit(1);
    expect(clusters.data?.length).toBe(1);
    expect(truth.data).toEqual([]);
  });
});
