import type { SummaryInput, SummaryOutput } from './input';

/** Deterministic fallback. The app never depends on the LLM being available. */
export function templateSummary(i: SummaryInput): SummaryOutput {
  const reasons = i.rules.length ? i.rules.map((r) => r.reason).join('. ') + '.' : 'No rule fired.';
  return {
    observed: `This receiver cluster scored ${i.score} (${i.tier}). ${reasons}`,
    why_it_matches: i.rules.length
      ? `${i.rules.length} rule${i.rules.length === 1 ? '' : 's'} fired across ${i.stats.txns} claims at ${i.stats.branches} branch${i.stats.branches === 1 ? '' : 'es'}.`
      : 'The claim pattern did not match any rule.',
    next_step: 'Suggested next step: verify the ID a second way and refer to compliance.',
  };
}
