import type { RuleHit, Tier } from '../detect/types';

export interface Summary {
  observed: string;
  whyItMatches: string;
  nextStep: string;
}

/**
 * Plain template built only from rule output (PRD section 14, step 8).
 * Used whenever no approved AI summary exists, so the demo never depends on the LLM.
 */
export function templateSummary({ score, tier, hits }: { score: number; tier: Tier; hits: RuleHit[] }): Summary {
  return {
    observed: `This receiver cluster scored ${score} (${tier}).`,
    whyItMatches: hits.length ? hits.map((h) => h.reason).join('. ') + '.' : 'No rule fired. It is in the queue because staff flagged it.',
    nextStep: 'Verify the ID a second way and refer to compliance.',
  };
}
