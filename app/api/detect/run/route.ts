import { NextResponse } from 'next/server';
import { getStaff } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { runDetection } from '@/lib/supabase/detection';

/** Admin-only detection run (FR-5). Idempotent: reruns replace rule output. */
export async function POST() {
  const staff = await getStaff();
  if (staff?.role !== 'admin') return NextResponse.json({ error: 'Admins only' }, { status: 403 });

  try {
    return NextResponse.json(await runDetection(createAdminClient(), staff.id));
  } catch {
    return NextResponse.json({ error: 'Detection run failed' }, { status: 500 });
  }
}
