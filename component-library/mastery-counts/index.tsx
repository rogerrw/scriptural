import { RANK_LABELS, RANKS, type Rank } from '@/lib/mastery';

const MasteryCounts = ({ ranks }: { ranks: readonly Rank[] }) => (
  <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
    {RANKS.map((rank) => (
      <div key={rank} className="flex flex-col-reverse">
        <dt className="text-xs text-muted-foreground">{RANK_LABELS[rank]}</dt>
        <dd className="text-2xl tabular-nums">
          {ranks.filter((candidate) => candidate === rank).length}
        </dd>
      </div>
    ))}
  </dl>
);

export default MasteryCounts;
