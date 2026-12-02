import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './database.types';
import { supabasePublicKey, supabaseUrl } from './env';

/** Browser client for Realtime. Uses the signed-in session, so RLS applies. */
export const createBrowserSupabase = () => createBrowserClient<Database>(supabaseUrl(), supabasePublicKey());
