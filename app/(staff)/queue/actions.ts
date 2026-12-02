'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { CASE_STATUSES, FRAUD_TYPES } from '@/lib/cases';
import { createUserClient } from '@/lib/supabase/server';

const Decision = z.object({
  clusterId: z.string().regex(/^C-[0-9a-f]{8}$/),
  status: z.enum(CASE_STATUSES),
  fraudType: z.union([z.enum(FRAUD_TYPES), z.literal('')]),
  pesoLoss: z.coerce.number().min(0).max(1_000_000_000),
  note: z.string().trim().max(1000),
});

// Postgres accepts null here; the generated RPC types just don't say so.
const sqlNull = <T>(value: T | '') => (value === '' ? null : value) as T;

export interface DecisionState {
  ok: boolean;
  message: string;
}

/** Saves the investigator decision. record_decision checks the role and writes the audit log. */
export async function decide(_prev: DecisionState | null, form: FormData): Promise<DecisionState> {
  const parsed = Decision.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, message: 'Check the decision fields and try again.' };

  const { clusterId, status, fraudType, pesoLoss, note } = parsed.data;
  const db = await createUserClient();
  const { error } = await db.rpc('record_decision', {
    p_cluster_id: clusterId,
    p_status: status,
    p_fraud_type: sqlNull(fraudType),
    p_peso_loss: pesoLoss,
    p_note: note || undefined,
  });
  if (error) return { ok: false, message: 'Could not save the decision. Try again.' };

  revalidatePath('/queue');
  revalidatePath('/network');
  revalidatePath('/dashboard');
  return { ok: true, message: `Saved as ${status}.` };
}
