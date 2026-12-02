import type { DetectConfig } from './config';
import type { RuleHit, Tier } from './types';

export const scoreOf = (hits: RuleHit[]) => Math.min(100, hits.reduce((sum, h) => sum + h.points, 0));

export function tierOf(score: number, cutoffs: DetectConfig['tiers']): Tier {
  if (score >= cutoffs.review) return 'Review';
  if (score >= cutoffs.watch) return 'Watch';
  return 'Low';
}
