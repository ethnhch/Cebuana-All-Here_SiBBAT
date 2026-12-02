import type { RuleHit, RuleId, Tier } from './types';

export interface Summary {
  observed: string;
  whyItMatches: string;
  nextStep: string;
}

/** What each rule suggests, in plain words. Written once, reviewed by the team. */
const MEANING: Record<RuleId, string> = {
  R1: 'many unrelated one-time senders, which is typical of a collector rather than a family',
  R2: 'claims spread across branches in a short window',
  R3: 'money picked up within minutes of arriving',
  R4: 'repeated transfers just under the reporting threshold',
  R5: 'several receiver IDs sharing the same one-time senders, which suggests one person rotating IDs',
};

const NEXT_STEP: Record<Tier, string> = {
  Review: 'Verify the receiver ID a second way, review the linked claims, and refer to compliance if the pattern holds.',
  Watch: 'Monitor the next claims for this receiver and ask the branch for a neutral second ID check.',
  Low: 'No action needed beyond the standard ID check.',
};

/** Predefined, deterministic summary from rule output only. No AI and no personal data. */
export function summarize({ score, tier, hits, escalations = 0 }: {
  score: number; tier: Tier; hits: RuleHit[]; escalations?: number;
}): Summary {
  const patterns = hits.map((h) => MEANING[h.rule]);
  const staff = escalations > 0 ? ` Tellers escalated or held it ${escalations} time${escalations === 1 ? '' : 's'}.` : '';

  return {
    observed: `This receiver cluster scored ${score} (${tier}). ${hits.map((h) => h.reason).join('. ')}${hits.length ? '.' : 'No rule fired.'}${staff}`,
    whyItMatches: patterns.length
      ? `The rules point to ${patterns.join('; ')}. This is a lead, not a verdict.`
      : 'It is in the queue because staff flagged it, not because of a claim pattern.',
    nextStep: NEXT_STEP[tier],
  };
}
