import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { supabaseSecretKey, supabaseUrl } from './env';

/**
 * Service-role client. Bypasses RLS, so call it only from server routes
 * and scripts, and only after checking the caller's role.
 */
export const createAdminClient = () =>
  createClient<Database>(supabaseUrl(), supabaseSecretKey(), { auth: { persistSession: false, autoRefreshToken: false } });
