import { summarize } from './summary';
import type { RuleHit, Tier } from './types';

export interface ExportCase {
  id: string;
  tier: Tier;
  score: number;
  status: string | null;
  fraudType: string | null;
  pesoLoss: number | null;
  hits: RuleHit[];
  branchIds: string[];
  claims: { ts: string; branch: string; amount: number }[];
  actions: { action: string; createdAt: string }[];
}

const peso = (n: number) => `PHP ${n.toLocaleString('en-PH')}`;

/** Case summary for compliance staff (FR-11). Tokens and IDs are left out. The tool does not file reports. */
export function caseMarkdown(c: ExportCase, exportedAt: Date): string {
  const s = summarize({ ...c, escalations: c.actions.filter((a) => a.action !== 'Cleared').length });
  const total = c.claims.reduce((sum, t) => sum + t.amount, 0);

  return [
    `# Case summary ${c.id}`,
    '',
    `Exported ${exportedAt.toISOString()}. Synthetic demo data. This is a lead for compliance review, not a finding.`,
    '',
    `- Tier: ${c.tier} (score ${c.score})`,
    `- Investigator status: ${c.status ?? 'Open'}`,
    `- Fraud type: ${c.fraudType ?? 'Not set'}`,
    `- Peso loss: ${c.pesoLoss !== null ? peso(c.pesoLoss) : 'Not set'}`,
    `- Branches: ${c.branchIds.join(', ') || 'None'}`,
    `- Claims: ${c.claims.length}, total ${peso(total)}`,
    '',
    '## Rules that fired',
    ...(c.hits.length ? c.hits.map((h) => `- ${h.rule} (+${h.points}): ${h.reason}`) : ['- None. Flagged by staff.']),
    '',
    '## Summary',
    s.observed,
    '',
    s.whyItMatches,
    '',
    `Suggested next step: ${s.nextStep}`,
    '',
    '## Teller actions',
    ...(c.actions.length ? c.actions.map((a) => `- ${a.createdAt}: ${a.action}`) : ['- None']),
    '',
  ].join('\n');
}
