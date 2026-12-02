import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TierBadge } from '@/components/tier-badge';
import { requireRole } from '@/lib/auth';
import { DEFAULT_CONFIG } from '@/lib/detect';
import { scorecard } from '@/lib/detect/evaluate';
import { tierOf } from '@/lib/detect/score';
import { getResultsData } from '@/lib/supabase/queries';

const NAMES: Record<string, string> = {
  P1: 'Fan-in mule ring', P2: 'Structuring', P4: 'ID rotation collector', P5: 'Rapid cash-out repeater',
  D1: 'Family receiver (decoy)', D2: 'Small shop (decoy)', D3: 'Remittance agent (decoy)', M1: 'Fresh-ID collector (known miss)',
};

export default async function ResultsPage() {
  await requireRole('admin');
  const { txns, clusters, labels } = await getResultsData();
  // Rule score only: teller boosts and decisions are not part of the test.
  const scored = clusters.map((c) => ({ ...c, tier: tierOf(c.score, DEFAULT_CONFIG.tiers) }));
  const card = scorecard(scored, txns, labels);
  const missDetected = card.results.find((r) => r.label === 'M1')?.detected;

  const headline = [
    { title: 'Planted patterns caught', value: `${card.planted.caught} of ${card.planted.total}` },
    { title: 'Decoys flagged', value: `${card.decoys.flagged} of ${card.decoys.total}` },
    { title: 'Known miss (M1)', value: missDetected ? 'Detected' : 'Not detected' },
    { title: 'Background receivers flagged', value: `${card.background.flagged} of ${card.background.total}` },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="text-xl font-semibold">Results</h1>
      <p className="text-sm text-muted-foreground">
        Tests of the rules on synthetic, planted data (SEED=42). These are not accuracy claims.
      </p>
      <div className="grid gap-3 sm:grid-cols-4">
        {headline.map((h) => (
          <Card key={h.title}>
            <CardHeader><CardTitle className="text-sm font-normal text-muted-foreground">{h.title}</CardTitle></CardHeader>
            <CardContent className="text-2xl font-semibold">{h.value}</CardContent>
          </Card>
        ))}
      </div>
      <Card className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-primary/10 bg-primary/5 text-left text-xs font-semibold uppercase tracking-wide text-primary">
              <tr><th className="px-4 py-3">Case</th><th className="px-4 py-3">Pattern</th><th className="px-4 py-3">Rule result</th><th className="px-4 py-3">Outcome</th></tr>
            </thead>
            <tbody className="divide-y divide-primary/10">
              {card.results.map((r) => (
                <tr key={r.label} className="transition-colors hover:bg-primary/4">
                  <td className="px-4 py-2.5 font-mono font-medium">{r.label}</td>
                  <td className="px-4 py-2.5">{NAMES[r.label] ?? r.label}</td>
                  <td className="px-4 py-2.5"><TierBadge tier={r.tier} score={r.score} /></td>
                  <td className="px-4 py-2.5 font-medium">{r.label.startsWith('P') ? (r.detected ? 'Caught' : 'Missed') : r.detected ? 'Flagged' : 'Not detected'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
