'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createUserClient } from '@/lib/supabase/server';

const Credentials = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export async function signIn(_prev: string | null, form: FormData): Promise<string | null> {
  const parsed = Credentials.safeParse(Object.fromEntries(form));
  if (!parsed.success) return 'Enter a valid email and password.';

  const db = await createUserClient();
  const { error } = await db.auth.signInWithPassword(parsed.data);
  if (error) return 'Email or password is incorrect.';

  redirect('/'); // Home redirects by role.
}

export async function signOut() {
  const db = await createUserClient();
  await db.auth.signOut();
  redirect('/login');
}
