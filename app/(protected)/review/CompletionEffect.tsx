import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { CosmeticValue } from '@/lib/unlocks';

const SPARKS = [0, 45, 90, 135, 180, 225, 270, 315];

const CompletionEffect = ({
  effect,
  children,
}: {
  effect: CosmeticValue<'completionEffect'>;
  children: ReactNode;
}) => (
  <div className={cn('relative shrink-0 rounded-full', effect === 'glow' && 'finish-glow')}>
    {children}
    {effect === 'sparks'
      ? SPARKS.map((angle) => (
          <span
            key={angle}
            aria-hidden
            className="finish-spark pointer-events-none absolute left-1/2 top-1/2 -ml-1 -mt-1 size-2 rounded-full bg-primary opacity-0"
            style={{ '--spark-angle': `${angle}deg` } as CSSProperties}
          />
        ))
      : null}
  </div>
);

export default CompletionEffect;
