import { z } from 'zod';
import type { Tier } from './detect/types';

// Keep in sync with the check constraint on case_reviews.fraud_type.
export const FRAUD_TYPES = [
  'Money mule collection', 'Fake remittance claim', 'Structuring',
  'Investment scam', 'Romance scam', 'Other',
] as const;

export const CASE_STATUSES = ['Confirmed', 'Cleared', 'Monitor'] as const;
export const TELLER_ACTIONS = ['Cleared', 'Escalate', 'Hold'] as const;
export const NOTE_CHIPS = ['Seemed coached', 'Someone waiting outside', 'Unsure who the sender is', 'ID details mismatch'] as const;
export const NOTE_MAX = 140;

export type CaseStatus = (typeof CASE_STATUSES)[number];
export type TellerAction = (typeof TELLER_ACTIONS)[number];

export const TIER_STYLE: Record<Tier, string> = {
  Low: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  Watch: 'bg-amber-100 text-amber-900 border-amber-300',
  Review: 'bg-red-100 text-red-900 border-red-300',
};

/** Shape returned by the counter_check and counter_action RPCs. */
export const CounterResult = z.object({
  found: z.boolean(),
  tier: z.enum(['Low', 'Watch', 'Review']),
  status: z.enum(CASE_STATUSES).nullable(),
  reasons: z.array(z.string()),
  advice: z.string(),
});
export type CounterResult = z.infer<typeof CounterResult>;

export const shortToken = (token: string) => `…${token.slice(-6)}`;
