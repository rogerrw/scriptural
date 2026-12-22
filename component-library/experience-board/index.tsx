import Link from 'next/link';

import { Card, CardContent, CardHeader, CardTitle } from '@/component-library/card';
import ProfileMark from '@/component-library/profile-mark';
import { Separator } from '@/component-library/separator';
import { experienceLevel } from '@/lib/experience';
import type { ExperienceLeader, ExperienceLeaders } from '@/lib/leaderboard';
import { cn } from '@/lib/utils';

const LeaderRow = ({
  leader,
  highlighted = false,
}: {
  leader: ExperienceLeader;
  highlighted?: boolean;
}) => (
  <li
    className={cn(
      'flex min-w-0 items-center gap-3 rounded-md px-2 py-1',
      highlighted && 'bg-primary/10',
    )}
  >
    <span
      className={cn(
        'min-w-6 shrink-0 text-right text-sm tabular-nums',
        highlighted ? 'font-semibold text-primary' : 'text-muted-foreground',
      )}
    >
      {leader.rank}
    </span>
    <Link
      href={`/users/${leader.id}`}
      className="flex min-h-11 min-w-0 flex-1 items-center gap-3 hover:underline"
    >
      <ProfileMark name={leader.username} image={leader.image} className="size-9 text-sm" />
      <span className="min-w-0 truncate text-sm">{leader.username}</span>
    </Link>
    <div className="flex shrink-0 flex-col items-end text-sm tabular-nums md:flex-row md:gap-6">
      <span>Level {experienceLevel(leader.experience).level}</span>
      <span className="text-muted-foreground md:min-w-20 md:text-right">
        {leader.experience} XP
      </span>
    </div>
  </li>
);

const ExperienceBoard = ({
  leaders,
  viewer,
  viewerId,
}: ExperienceLeaders & { viewerId: string }) => (
  <Card className="min-w-0 border-none">
    <CardHeader>
      <CardTitle className="text-lg">Experience</CardTitle>
    </CardHeader>
    <CardContent className="px-4">
      {leaders.length === 0 ? (
        <p className="px-2 text-sm text-muted-foreground">No experience yet</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {leaders.map((leader) => (
            <LeaderRow key={leader.id} leader={leader} highlighted={leader.id === viewerId} />
          ))}
        </ol>
      )}
      {viewer ? (
        <>
          <Separator className="my-2" />
          <ol start={viewer.rank}>
            <LeaderRow leader={viewer} />
          </ol>
        </>
      ) : null}
    </CardContent>
  </Card>
);

export default ExperienceBoard;
