import { tokenize } from '../../lib/detect/normalize';
import type { Transaction } from '../../lib/detect/types';

export type Label = 'P1' | 'P2' | 'P4' | 'P5' | 'D1' | 'D2' | 'D3' | 'M1' | 'noise';

export const BRANCHES = [
  { id: 'MKT', name: 'Makati', city: 'Makati', lat: 14.5547, lng: 121.0244 },
  { id: 'QC', name: 'Quezon City', city: 'Quezon City', lat: 14.676, lng: 121.0437 },
  { id: 'CEB', name: 'Cebu', city: 'Cebu City', lat: 10.3157, lng: 123.8854 },
  { id: 'DVO', name: 'Davao', city: 'Davao City', lat: 7.1907, lng: 125.4553 },
] as const;

type BranchId = (typeof BRANCHES)[number]['id'];

/** Synthetic receiver IDs for the demo cheat sheet. Never written to the database. */
export interface DemoReceiver {
  label: Label;
  description: string;
  rawId: string;
  token: string;
}

export interface SeedData {
  transactions: Transaction[];
  labels: Record<string, Label>;
  demoReceivers: DemoReceiver[];
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const START = Date.UTC(2026, 10, 1);
const NOISE_TARGET = 334;

/** mulberry32: tiny seeded PRNG, so every run gives identical data. */
function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateSeed(tokenKey: string, seed = 42): SeedData {
  const rand = prng(seed);
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const pick = <T>(list: readonly T[]) => list[int(0, list.length - 1)];
  const digits = (n: number) => Array.from({ length: n }, () => int(0, 9)).join('');

  const transactions: Transaction[] = [];
  const labels: Record<string, Label> = {};
  const demoReceivers: DemoReceiver[] = [];

  const newReceiver = (label: Label, description?: string) => {
    const rawId = `UMID-${digits(4)}-${digits(7)}`;
    const token = tokenize(rawId, tokenKey);
    if (description) demoReceivers.push({ label, description, rawId, token });
    return token;
  };
  const newSender = () => tokenize(`SND-${digits(10)}`, tokenKey);

  const add = (label: Label, t: { at: number; sender: string; receiver: string; branch: BranchId; amount: number; minutes: number }) => {
    const id = `T${String(transactions.length + 1).padStart(4, '0')}`;
    transactions.push({
      id,
      ts: new Date(t.at).toISOString(),
      senderToken: t.sender,
      receiverToken: t.receiver,
      claimBranchId: t.branch,
      amount: t.amount,
      minutesToClaim: t.minutes,
    });
    labels[id] = label;
  };

  const day = (d: number, hour = 9) => START + d * DAY + hour * HOUR;
  const smallAmount = () => int(10, 180) * 50;

  // P1 fan-in ring: 9 one-time senders, 3 branches, 32 hours, fast claims.
  const p1 = newReceiver('P1', 'Fan-in mule ring');
  for (let i = 0; i < 9; i++)
    add('P1', { at: day(24, 8) + i * 4 * HOUR, sender: newSender(), receiver: p1, branch: (['MKT', 'QC', 'CEB'] as const)[i % 3], amount: int(60, 180) * 50, minutes: int(5, 25) });

  // P2 structuring: 2 pairs, 4 transfers each just under the demo threshold in 5 days.
  (['CEB', 'DVO'] as const).forEach((branch, k) => {
    const sender = newSender();
    const receiver = newReceiver('P2', `Structuring pair ${k + 1}`);
    for (const offset of [0, 1, 3, 4])
      add('P2', { at: day(5 + k * 9 + offset, int(9, 16)), sender, receiver, branch, amount: int(45_500, 49_800), minutes: int(120, 600) });
  });

  // P4 ID rotation: 3 tokens, 4 claims each, 6 senders that each pay two of the tokens.
  const p4 = [0, 1, 2].map((i) => newReceiver('P4', `ID rotation collector, ID ${i + 1} of 3`));
  const p4Senders = Array.from({ length: 6 }, newSender);
  const p4Pairs: [number, number][] = [[0, 2], [0, 2], [0, 1], [0, 1], [1, 2], [1, 2]];
  p4Pairs.forEach(([a, b], s) => {
    for (const r of [a, b])
      add('P4', { at: day(15 + (s % 4), int(8, 18)), sender: p4Senders[s], receiver: p4[r], branch: r === 1 ? 'QC' : 'MKT', amount: smallAmount(), minutes: int(35, 90) });
  });

  // P5 rapid cash-out: 6 claims minutes after availability, 2 branches.
  const p5 = newReceiver('P5', 'Rapid cash-out repeater');
  for (let i = 0; i < 6; i++)
    add('P5', { at: day(10, 8) + i * 12 * HOUR, sender: newSender(), receiver: p5, branch: i % 2 ? 'CEB' : 'MKT', amount: smallAmount(), minutes: int(2, 9) });

  // D1 family: 4 relatives send repeatedly, and also pay a sibling. One branch, slow claims.
  const d1 = newReceiver('D1', 'Family receiver (Dela Cruz household)');
  const d1Sibling = newReceiver('D1', 'Family sibling (Dela Cruz household)');
  for (let s = 0; s < 4; s++) {
    const sender = newSender();
    for (const d of [2 + s, 12 + s, 22 + s])
      add('D1', { at: day(d, int(9, 17)), sender, receiver: d1, branch: 'QC', amount: smallAmount(), minutes: int(600, 2880) });
    add('D1', { at: day(18 + s, 10), sender, receiver: d1Sibling, branch: 'QC', amount: smallAmount(), minutes: int(600, 2880) });
  }

  // D2 small shop: 6 repeat customers, all active in the same week.
  const d2 = newReceiver('D2', 'Small shop');
  for (let s = 0; s < 6; s++) {
    const sender = newSender();
    for (const d of [1 + s, 9 + s, 20 + s, 27])
      add('D2', { at: day(d, int(9, 17)), sender, receiver: d2, branch: 'MKT', amount: smallAmount(), minutes: int(60, 480) });
  }

  // D3 remittance agent: 15 senders in one week, 12 of them regulars.
  const d3 = newReceiver('D3', 'Remittance agent');
  for (let s = 0; s < 15; s++) {
    const sender = newSender();
    const days = s < 12 ? [s % 6, 8 + (s % 6), 20 + (s % 8)] : [9 + s - 12];
    for (const d of days)
      add('D3', { at: day(d, int(9, 17)), sender, receiver: d3, branch: 'DVO', amount: smallAmount(), minutes: int(40, 300) });
  }

  // M1 known miss: fresh ID, fresh senders, slow and spread-out claims.
  const m1 = newReceiver('M1', 'Known miss: fresh-ID collector');
  for (let i = 0; i < 6; i++)
    add('M1', { at: day(1 + i * 5, int(9, 17)), sender: newSender(), receiver: m1, branch: 'CEB', amount: smallAmount(), minutes: int(720, 2000) });

  // Noise: everyday receivers with a couple of regulars and the odd one-time sender.
  let noise = 0;
  while (noise < NOISE_TARGET) {
    const receiver = newReceiver('noise');
    const home = pick(BRANCHES).id;
    const claim = () => (rand() < 0.85 ? home : pick(BRANCHES).id);
    const minutes = () => (rand() < 0.15 ? int(5, 29) : int(45, 2880));
    const send = (sender: string) => {
      add('noise', { at: day(int(0, 29), int(7, 19)), sender, receiver, branch: claim(), amount: smallAmount(), minutes: minutes() });
      noise++;
    };

    for (let r = int(1, 2); r > 0; r--) {
      const regular = newSender();
      for (let n = int(3, 5); n > 0; n--) send(regular);
    }
    for (let o = int(0, 2); o > 0; o--) send(newSender());
  }

  transactions.sort((a, b) => a.ts.localeCompare(b.ts) || a.id.localeCompare(b.id));
  return { transactions, labels, demoReceivers };
}
