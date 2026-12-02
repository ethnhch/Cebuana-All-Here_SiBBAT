import type { Tier, Transaction } from './types';

export interface DashboardCluster {
  id: string;
  receiverTokens: string[];
  tier: Tier;
  status: 'Confirmed' | 'Cleared' | 'Monitor' | null;
  fraudType: string | null;
  pesoLoss: number | null;
}

export interface Dashboard {
  flagged: number;
  confirmed: number;
  pesosLost: number;
  counterHolds: number;
  timeToLinkHours: number | null;
  falseFlagRate: number | null;
  lossByType: { type: string; loss: number }[];
  weekly: { week: string; flaggedClaims: number; allClaims: number }[];
  branchExposure: { branch: string; percent: number; flaggedClaims: number; claims: number }[];
}

const HOUR = 3_600_000;
const weekOf = (iso: string) => {
  const d = new Date(iso);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); // back to Monday
  return d.toISOString().slice(0, 10);
};

/** HQ totals and trends from clusters, claims and teller actions. Pure, so it is easy to test. */
export function computeDashboard(clusters: DashboardCluster[], txns: Transaction[], holds: number): Dashboard {
  const isFlagged = (c: DashboardCluster) => c.tier !== 'Low' || c.status === 'Confirmed';
  const flaggedIds = new Set(clusters.filter(isFlagged).flatMap((c) => c.receiverTokens));
  const confirmed = clusters.filter((c) => c.status === 'Confirmed');
  const reviewed = clusters.filter((c) => c.status !== null);

  // Hours from a flagged cluster's first claim to its first claim at a different branch.
  const claimsByCluster = new Map<string, Transaction[]>();
  const clusterOf = new Map(clusters.filter(isFlagged).flatMap((c) => c.receiverTokens.map((t) => [t, c.id] as const)));
  for (const t of txns) {
    const id = clusterOf.get(t.receiverToken);
    if (id) claimsByCluster.set(id, [...(claimsByCluster.get(id) ?? []), t]);
  }
  const links = [...claimsByCluster.values()].flatMap((list) => {
    const sorted = [...list].sort((a, b) => a.ts.localeCompare(b.ts));
    const second = sorted.find((t) => t.claimBranchId !== sorted[0].claimBranchId);
    return second ? [(Date.parse(second.ts) - Date.parse(sorted[0].ts)) / HOUR] : [];
  });

  const lossByType = new Map<string, number>();
  for (const c of confirmed) lossByType.set(c.fraudType ?? 'Not set', (lossByType.get(c.fraudType ?? 'Not set') ?? 0) + (c.pesoLoss ?? 0));

  const weekly = new Map<string, { flaggedClaims: number; allClaims: number }>();
  const branches = new Map<string, { flaggedClaims: number; claims: number }>();
  for (const t of txns) {
    const flagged = flaggedIds.has(t.receiverToken) ? 1 : 0;
    const w = weekly.get(weekOf(t.ts)) ?? { flaggedClaims: 0, allClaims: 0 };
    weekly.set(weekOf(t.ts), { flaggedClaims: w.flaggedClaims + flagged, allClaims: w.allClaims + 1 });
    const b = branches.get(t.claimBranchId) ?? { flaggedClaims: 0, claims: 0 };
    branches.set(t.claimBranchId, { flaggedClaims: b.flaggedClaims + flagged, claims: b.claims + 1 });
  }

  return {
    flagged: clusters.filter(isFlagged).length,
    confirmed: confirmed.length,
    pesosLost: confirmed.reduce((sum, c) => sum + (c.pesoLoss ?? 0), 0),
    counterHolds: holds,
    timeToLinkHours: links.length ? Math.round(links.reduce((a, b) => a + b, 0) / links.length) : null,
    falseFlagRate: reviewed.length ? reviewed.filter((c) => c.status === 'Cleared').length / reviewed.length : null,
    lossByType: [...lossByType].map(([type, loss]) => ({ type, loss })),
    weekly: [...weekly].sort(([a], [b]) => a.localeCompare(b)).map(([week, v]) => ({ week, ...v })),
    branchExposure: [...branches].sort(([a], [b]) => a.localeCompare(b))
      .map(([branch, v]) => ({ branch, ...v, percent: Math.round((v.flaggedClaims / v.claims) * 1000) / 10 })),
  };
}
