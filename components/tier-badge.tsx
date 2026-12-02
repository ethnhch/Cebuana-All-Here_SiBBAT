import { Badge } from '@/components/ui/badge';
import { TIER_STYLE } from '@/lib/cases';
import type { Tier } from '@/lib/detect/types';

export function TierBadge({ tier, score }: { tier: Tier; score?: number }) {
  return (
    <Badge variant="outline" className={TIER_STYLE[tier]}>
      {tier}{score !== undefined && ` · ${score}`}
    </Badge>
  );
}
