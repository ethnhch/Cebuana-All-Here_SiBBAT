/**
 * Resets the demo: loads synthetic claims, demo accounts and config, then runs detection.
 * Run with `npm run seed`. Uses the service-role key, so it is a local script only.
 */
import { writeFileSync } from 'node:fs';
import { DEFAULT_CONFIG } from '../../lib/detect';
import { createAdminClient } from '../../lib/supabase/admin';
import { runDetection, toRow } from '../../lib/supabase/detection';
import { BRANCHES, generateSeed } from './generate';

const DEMO_USERS = [
  { email: 'teller@cebuana.demo', role: 'teller', branch_id: 'MKT' },
  { email: 'investigator@cebuana.demo', role: 'investigator', branch_id: null },
  { email: 'hq@cebuana.demo', role: 'hq', branch_id: null },
  { email: 'admin@cebuana.demo', role: 'admin', branch_id: null },
] as const;

const db = createAdminClient();

async function step<T>(label: string, run: () => PromiseLike<{ error: unknown; data?: T }>) {
  const { error, data } = await run();
  if (error) throw new Error(`${label}: ${JSON.stringify(error)}`);
  console.log(`✓ ${label}`);
  return data;
}

async function ensureUser(email: string, password: string): Promise<string> {
  const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.user) return created.user.id;

  const { data: list } = await db.auth.admin.listUsers({ perPage: 1000 });
  const existing = list?.users.find((u) => u.email === email);
  if (!existing) throw new Error(`Could not create ${email}: ${error?.message}`);
  await db.auth.admin.updateUserById(existing.id, { password });
  return existing.id;
}

async function main() {
  const tokenKey = process.env.TOKEN_HMAC_KEY;
  const password = process.env.DEMO_PASSWORD;
  if (!tokenKey || tokenKey.length < 32) throw new Error('Set TOKEN_HMAC_KEY (32+ characters) in .env.local');
  if (!password || password.length < 8) throw new Error('Set DEMO_PASSWORD (8+ characters) in .env.local');

  const seed = generateSeed(tokenKey);

  await step('token key stored in Vault', () => db.rpc('set_token_key', { new_key: tokenKey }));

  // Clearing clusters cascades to rule hits, reviews and summaries.
  await step('previous demo run cleared', () => db.from('counter_actions').delete().gte('id', 0));
  await step('clusters cleared', () => db.from('clusters').delete().neq('id', ''));
  await step('transactions cleared', () => db.from('transactions').delete().neq('id', ''));

  await step('branches', () => db.from('branches').upsert([...BRANCHES]));
  await step('config', () =>
    db.from('config').upsert(Object.entries(DEFAULT_CONFIG).map(([key, value]) => ({ key, value }))));
  await step(`${seed.transactions.length} transactions`, () => db.from('transactions').insert(seed.transactions.map(toRow)));
  await step('ground truth', () =>
    db.from('ground_truth').insert(Object.entries(seed.labels).map(([transaction_id, label]) => ({ transaction_id, label }))));


  const profiles: { user_id: string; role: (typeof DEMO_USERS)[number]['role']; branch_id: string | null }[] = [];
  for (const { email, role, branch_id } of DEMO_USERS)
    profiles.push({ user_id: await ensureUser(email, password), role, branch_id });
  await step('demo accounts', () => db.from('profiles').upsert(profiles));

  const result = await runDetection(db);
  console.log(`✓ detection: ${result.flagged} of ${result.clusters} clusters flagged in ${result.ms} ms`);

  // Synthetic IDs only, for typing into Counter Check during the demo.
  const cheatSheet = seed.demoReceivers.map(({ label, description, rawId }) => ({ label, description, rawId }));
  writeFileSync(new URL('./demo-ids.json', import.meta.url), JSON.stringify(cheatSheet, null, 2) + '\n');
  console.table(cheatSheet);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
