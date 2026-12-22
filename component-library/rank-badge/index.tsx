import { Badge } from '@/component-library/badge';
import { RANK_LABELS } from '@/lib/mastery';
import type { VerseMastery } from '@/lib/progress';
import { cn } from '@/lib/utils';

const RankBadge = ({ mastery }: { mastery: VerseMastery }) => (
  <span className="flex flex-wrap items-center gap-2">
    <Badge
      variant={mastery.rank === 'mastered' ? 'default' : 'secondary'}
      className={cn(mastery.overdue && 'opacity-50')}
    >
      {RANK_LABELS[mastery.rank]}
    </Badge>
    {mastery.overdue ? <span className="text-xs text-muted-foreground">Needs review</span> : null}
  </span>
);

export default RankBadge;
