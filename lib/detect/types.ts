export type Tier = 'Low' | 'Watch' | 'Review';
export type RuleId = 'R1' | 'R2' | 'R3' | 'R4' | 'R5';

/** One remittance claim. `ts` is when the money became available. */
export interface Transaction {
  id: string;
  ts: string;
  senderToken: string;
  receiverToken: string;
  claimBranchId: string;
  amount: number;
  minutesToClaim: number;
}

export interface RuleHit {
  rule: RuleId;
  points: number;
  reason: string;
}

export interface ClusterStats {
  senders: number;
  branches: number;
  txns: number;
  windowHours: number;
  totalAmount: number;
  branchIds: string[];
  lastActivity: string;
}

export interface Cluster {
  id: string;
  receiverTokens: string[];
  score: number;
  tier: Tier;
  hits: RuleHit[];
  stats: ClusterStats;
}
