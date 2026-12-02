import { createHash } from 'node:crypto';
import type { DetectConfig } from './config';
import type { Transaction } from './types';

class UnionFind {
  private parent = new Map<string, string>();

  find(x: string): string {
    const p = this.parent.get(x) ?? x;
    if (p === x) return x;
    const root = this.find(p);
    this.parent.set(x, root);
    return root;
  }

  union(a: string, b: string) {
    const [ra, rb] = [this.find(a), this.find(b)];
    if (ra !== rb) this.parent.set(rb, ra);
  }
}

export function countBy<T>(items: T[], key: (item: T) => string) {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return counts;
}

/**
 * Group receiver tokens that share enough one-time-ish senders.
 * Repeat senders (families paying several relatives) never cause a merge.
 */
export function mergeReceivers(txns: Transaction[], cfg: DetectConfig['merge']): string[][] {
  const sendCount = countBy(txns, (t) => t.senderToken);
  const receiversBySender = new Map<string, Set<string>>();
  for (const t of txns) {
    if (!receiversBySender.has(t.senderToken)) receiversBySender.set(t.senderToken, new Set());
    receiversBySender.get(t.senderToken)!.add(t.receiverToken);
  }

  const sharedCount = new Map<string, number>();
  for (const [sender, receivers] of receiversBySender) {
    if (sendCount.get(sender)! > cfg.oneTimeMaxTxns || receivers.size < 2) continue;
    const list = [...receivers].sort();
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const pair = `${list[i]}|${list[j]}`;
        sharedCount.set(pair, (sharedCount.get(pair) ?? 0) + 1);
      }
  }

  const uf = new UnionFind();
  for (const [pair, shared] of sharedCount) {
    if (shared < cfg.minShared) continue;
    const [a, b] = pair.split('|');
    uf.union(a, b);
  }

  const groups = new Map<string, string[]>();
  for (const receiver of new Set(txns.map((t) => t.receiverToken))) {
    const root = uf.find(receiver);
    groups.set(root, [...(groups.get(root) ?? []), receiver]);
  }
  return [...groups.values()].map((g) => g.sort());
}

/** Stable across reruns, so teller actions and reviews stay attached. */
export const clusterId = (tokens: string[]) =>
  'C-' + createHash('sha256').update([...tokens].sort().join(',')).digest('hex').slice(0, 8);
