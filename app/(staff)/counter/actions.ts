'use server';

import { z } from 'zod';
import { CounterResult, NOTE_MAX, TELLER_ACTIONS, type TellerAction } from '@/lib/cases';
import { createUserClient } from '@/lib/supabase/server';

// The raw ID only passes through to the RPC, which tokenizes it. It is never logged or stored.
const RawId = z.string().trim().min(4).max(40);

export type Outcome = { ok: true; result: CounterResult } | { ok: false; error: string };

const fail = (error: string): Outcome => ({ ok: false, error });

function toOutcome(data: unknown, error: unknown): Outcome {
  if (error) return fail('Check failed. Verify the claim manually and try again.');
  const parsed = CounterResult.safeParse(data);
  return parsed.success ? { ok: true, result: parsed.data } : fail('Unexpected response. Verify manually.');
}

export async function checkReceiver(rawId: string): Promise<Outcome> {
  const id = RawId.safeParse(rawId);
  if (!id.success) return fail('Enter the receiver ID as shown on the card.');

  const db = await createUserClient();
  const { data, error } = await db.rpc('counter_check', { raw_id: id.data });
  return toOutcome(data, error);
}

export async function recordAction(rawId: string, action: TellerAction, note: string): Promise<Outcome> {
  const input = z.object({ id: RawId, action: z.enum(TELLER_ACTIONS), note: z.string().trim().max(NOTE_MAX) })
    .safeParse({ id: rawId, action, note });
  if (!input.success) return fail('Could not record that action.');

  const db = await createUserClient();
  const { data, error } = await db.rpc('counter_action', {
    raw_id: input.data.id,
    act: input.data.action,
    note: input.data.note || undefined,
  });
  return toOutcome(data, error);
}
