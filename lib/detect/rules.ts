import type { DetectConfig } from './config';
import type { RuleHit, Transaction } from './types';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export const sentAt = (t: Transaction) => Date.parse(t.ts);
export const claimedAt = (t: Transaction) => sentAt(t) + t.minutesToClaim * 60_000;

export interface RuleContext {
  txns: Transaction[];
  receiverTokens: string[];
  isOneTime: (sender: string) => boolean;
  cfg: DetectConfig;
}

/** Every slice of `items` that starts at one item and spans at most `spanMs`. */
function windows<T>(items: T[], time: (item: T) => number, spanMs: number): T[][] {
  const sorted = [...items].sort((a, b) => time(a) - time(b));
  return sorted.map((first, i) => {
    const end = time(first) + spanMs;
    let j = i;
    while (j < sorted.length && time(sorted[j]) <= end) j++;
    return sorted.slice(i, j);
  });
}

const distinct = <T>(values: T[]) => [...new Set(values)];
const peso = (n: number) => `₱${n.toLocaleString('en-PH')}`;

function fanIn({ txns, isOneTime, cfg }: RuleContext): RuleHit | null {
  const { minSenders, windowDays, oneTimeRatio, points } = cfg.r1;
  let best: { senders: number; oneTime: number } | null = null;

  for (const w of windows(txns, sentAt, windowDays * DAY)) {
    const senders = distinct(w.map((t) => t.senderToken));
    const oneTime = senders.filter(isOneTime).length;
    const qualifies = senders.length >= minSenders && oneTime / senders.length >= oneTimeRatio;
    if (qualifies && senders.length > (best?.senders ?? 0)) best = { senders: senders.length, oneTime };
  }

  return best && {
    rule: 'R1',
    points,
    reason: `${best.senders} distinct senders in ${windowDays} days, ${best.oneTime} of them one-time`,
  };
}

function branchSpread({ txns, cfg }: RuleContext): RuleHit | null {
  const { minBranches, windowHours, points } = cfg.r2;
  const most = Math.max(0, ...windows(txns, claimedAt, windowHours * HOUR)
    .map((w) => distinct(w.map((t) => t.claimBranchId)).length));

  return most >= minBranches
    ? { rule: 'R2', points, reason: `Claimed at ${most} branches within ${windowHours} hours` }
    : null;
}

function rapidCashOut({ txns, cfg }: RuleContext): RuleHit | null {
  const { minClaims, maxMinutes, points } = cfg.r3;
  const fast = txns.filter((t) => t.minutesToClaim <= maxMinutes).length;

  return fast >= minClaims
    ? { rule: 'R3', points, reason: `${fast} claims picked up within ${maxMinutes} minutes of availability` }
    : null;
}

function structuring({ txns, cfg }: RuleContext): RuleHit | null {
  const { threshold, band, minTransfers, windowDays, points } = cfg.r4;
  const nearThreshold = txns.filter((t) => t.amount < threshold && t.amount >= threshold * (1 - band));
  const most = Math.max(0, ...windows(nearThreshold, sentAt, windowDays * DAY).map((w) => w.length));

  return most >= minTransfers
    ? { rule: 'R4', points, reason: `${most} transfers just under the ${peso(threshold)} demo threshold within ${windowDays} days` }
    : null;
}

function clusterMerge({ receiverTokens, cfg }: RuleContext): RuleHit | null {
  return receiverTokens.length >= 2
    ? { rule: 'R5', points: cfg.r5.points, reason: `${receiverTokens.length} receiver IDs linked through shared one-time senders` }
    : null;
}

export const RULES = [fanIn, branchSpread, rapidCashOut, structuring, clusterMerge];

export function applyRules(ctx: RuleContext): RuleHit[] {
  return RULES.map((rule) => rule(ctx)).filter((hit): hit is RuleHit => hit !== null);
}
