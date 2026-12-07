import { cn } from '@/lib/utils';

type ScoreBand = 'high' | 'good' | 'mid' | 'low';

export function scoreBand(score: number): ScoreBand {
  if (score > 95) {
    return 'high';
  }
  if (score >= 80) {
    return 'good';
  }
  if (score >= 60) {
    return 'mid';
  }
  return 'low';
}

const bandClass: Record<ScoreBand, string> = {
  high: 'text-[hsl(var(--score-high))]',
  good: 'text-[hsl(var(--score-good))]',
  mid: 'text-[hsl(var(--score-mid))]',
  low: 'text-[hsl(var(--score-low))]',
};

const ScoreRing = ({ score }: { score: number }) => {
  const rounded = Math.round(score);
  const band = scoreBand(score);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const filled = Math.min(100, Math.max(0, rounded));
  const offset = circumference * (1 - filled / 100);

  return (
    <div
      className={cn('relative size-32 shrink-0', bandClass[band])}
      role="img"
      aria-label={`Score ${rounded}`}
    >
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={radius} fill="none" strokeWidth="7" className="stroke-border" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          className="stroke-current"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-4xl tabular-nums leading-none">{rounded}</span>
        <span className="mt-1 font-mono text-xs tracking-wide text-muted-foreground">Score</span>
      </div>
    </div>
  );
};

export default ScoreRing;
