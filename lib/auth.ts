import 'server-only';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { createUserClient } from './supabase/server';

export type Role = 'teller' | 'investigator' | 'hq' | 'admin';

export interface Staff {
  id: string;
  email: string;
  role: Role;
  branchId: string | null;
}

export const HOME: Record<Role, string> = {
  teller: '/counter',
  investigator: '/queue',
  hq: '/dashboard',
  admin: '/queue',
};

/** Signed-in staff member with their role from `profiles`. Cached per request. */
export const getStaff = cache(async (): Promise<Staff | null> => {
  const db = await createUserClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;

  const { data } = await db.from('profiles').select('role, branch_id').eq('user_id', user.id).single();
  return data && { id: user.id, email: user.email ?? '', role: data.role, branchId: data.branch_id };
});

/** UI gate only. RLS and the RPCs enforce the same rules in the database. */
export async function requireRole(...roles: Role[]): Promise<Staff> {
  const staff = await getStaff();
  if (!staff) redirect('/login');
  if (!roles.includes(staff.role)) redirect(HOME[staff.role]);
  return staff;
}
