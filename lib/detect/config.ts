/**
 * Default thresholds. The `config` table can override any of these,
 * so tuning never needs a code change.
 */
export const DEFAULT_CONFIG = {
  r1: { minSenders: 5, windowDays: 7, oneTimeRatio: 0.6, points: 35 },
  r2: { minBranches: 3, windowHours: 48, points: 25 },
  r3: { minClaims: 3, maxMinutes: 30, points: 15 },
  // Demo threshold only, not a regulatory figure.
  r4: { threshold: 50_000, band: 0.1, minTransfers: 3, windowDays: 5, points: 30 },
  r5: { points: 20 },
  merge: { minShared: 2, oneTimeMaxTxns: 2 },
  tiers: { watch: 30, review: 60 },
  // Used by the database (teller actions, flag expiry), not by detect().
  feedback: { boost: 15, flagExpiryDays: 30 },
};

export type DetectConfig = typeof DEFAULT_CONFIG;
