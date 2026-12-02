function required(name: string, value: string | undefined): string {
  const trimmed = value?.trim();
  if (!trimmed) throw new Error(`Missing env var ${name}. See .env.example.`);
  return trimmed;
}

// Accepts the new publishable key or the legacy anon key. Both are safe in the browser.
export const supabaseUrl = () => required('NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL);
export const supabasePublicKey = () =>
  required('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

// Server only. Bypasses RLS.
export const supabaseSecretKey = () =>
  required('SUPABASE_SECRET_KEY', process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY);
