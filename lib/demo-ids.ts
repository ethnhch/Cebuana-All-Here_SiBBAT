import 'server-only';
import { tokenize } from './detect/normalize';
import demoIds from '../supabase/seed/demo-ids.json';

/**
 * Demo only. The database stores hashed receiver tokens, never raw IDs. The seed script
 * writes the synthetic IDs it planted to supabase/seed/demo-ids.json, so for those few
 * receivers we can show the readable ID by hashing them again with the same key.
 * Receivers that are not in that file keep showing their token. Returns {} when
 * TOKEN_HMAC_KEY is missing, so the screens still work. Never use this with real data.
 */
export function demoRawIds(): Record<string, string> {
  const key = process.env.TOKEN_HMAC_KEY;
  if (!key) return {};
  return Object.fromEntries(demoIds.map((d) => [tokenize(d.rawId, key), d.rawId]));
}
