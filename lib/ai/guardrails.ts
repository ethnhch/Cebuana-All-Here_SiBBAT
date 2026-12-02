import type { SummaryInput, SummaryOutput } from './input';

const BANNED = /\b(fraudster|fraudsters|criminal|criminals|guilty|scammer|thief|steal|stole|laundering)\b/i;
// Looks like a token (long hex), an ID number (7+ digits), or a UMID/passport style code.
const ID_LIKE = /\b[a-f0-9]{16,}\b|\d{7,}|\b[A-Z]{2,5}-?\d{6,}\b/i;

const numbersIn = (text: string): string[] =>
  (text.replace(/(\d),(?=\d{3}\b)/g, '$1').match(/\d+(?:\.\d+)?/g) ?? []).map((n) => String(Number(n)));

export interface GuardResult {
  ok: boolean;
  problems: string[];
}

/** Checks model output before it is saved. A failure means: use the template instead. */
export function checkOutput(out: SummaryOutput, input: SummaryInput): GuardResult {
  const text = `${out.observed} ${out.why_it_matches} ${out.next_step}`;
  const problems: string[] = [];
  if (BANNED.test(text)) problems.push('accusation word');
  if (ID_LIKE.test(text)) problems.push('token or ID pattern');
  const allowed = new Set(numbersIn(JSON.stringify(input)));
  const unknown = numbersIn(text).filter((n) => !allowed.has(n));
  if (unknown.length) problems.push(`numbers not in input: ${[...new Set(unknown)].join(', ')}`);
  return { ok: problems.length === 0, problems };
}
