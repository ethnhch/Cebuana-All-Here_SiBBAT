import { createHash } from 'node:crypto';
import { z } from 'zod';

/** The only data the model ever sees. No tokens, names, phone numbers or IDs. */
export const SummaryInput = z
  .object({
    tier: z.enum(['Low', 'Watch', 'Review']),
    score: z.number(),
    rules: z.array(z.object({ rule: z.string(), points: z.number(), reason: z.string() }).strict()),
    stats: z
      .object({ senders: z.number(), branches: z.number(), txns: z.number(), windowHours: z.number() })
      .strict(),
    tellerEscalations: z.number(),
  })
  .strict();
export type SummaryInput = z.infer<typeof SummaryInput>;

/** Shape of what the route loads from the database. Extra fields are dropped, not forwarded. */
export interface ClusterForSummary {
  tier: string;
  score: number;
  stats: Record<string, unknown>;
  hits: { rule: string; points: number; reason: string }[];
}

/** Copies allow-listed fields only, then validates strictly. */
export function buildSummaryInput(c: ClusterForSummary, tellerEscalations: number): SummaryInput {
  return SummaryInput.parse({
    tier: c.tier,
    score: c.score,
    rules: c.hits.map((h) => ({ rule: h.rule, points: h.points, reason: h.reason })),
    stats: {
      senders: c.stats.senders,
      branches: c.stats.branches,
      txns: c.stats.txns,
      windowHours: c.stats.windowHours,
    },
    tellerEscalations,
  });
}

export const hashInput = (i: SummaryInput) => createHash('sha256').update(JSON.stringify(i)).digest('hex');

/** Output the model must return. */
export const SummaryOutput = z
  .object({ observed: z.string().min(1), why_it_matches: z.string().min(1), next_step: z.string().min(1) })
  .strict();
export type SummaryOutput = z.infer<typeof SummaryOutput>;

export const SYSTEM_PROMPT = [
  'You help a bank investigator read a rule-based flag on a remittance receiver cluster.',
  'Use only the facts in the JSON the user sends. Do not invent numbers, names or events.',
  'Write in an advisory tone. Never accuse anyone and never state that fraud occurred. This is a lead, not a verdict.',
  'Return JSON with exactly three string fields: "observed", "why_it_matches", "next_step".',
  'Keep the three fields to 3 or 4 sentences in total. "next_step" is a suggested action for a human.',
].join(' ');

export const userPrompt = (i: SummaryInput) => JSON.stringify(i);
