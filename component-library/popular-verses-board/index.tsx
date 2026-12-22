import { Card, CardContent, CardHeader, CardTitle } from '@/component-library/card';
import type { PopularVerse } from '@/lib/leaderboard';
import { verseReference } from '@/lib/reviewSession';

const PopularVersesBoard = ({ verses }: { verses: PopularVerse[] }) => (
  <Card className="min-w-0 border-none">
    <CardHeader>
      <CardTitle className="text-lg">Popular verses</CardTitle>
    </CardHeader>
    <CardContent>
      {verses.length === 0 ? (
        <p className="text-sm text-muted-foreground">No reviewed verses yet</p>
      ) : (
        <ol className="flex flex-col">
          {verses.map((verse) => {
            const reference = verseReference(verse);
            return (
              <li
                key={`${reference} ${verse.translation}`}
                className="flex min-h-11 min-w-0 items-center gap-3 text-sm"
              >
                <span className="min-w-0 break-words">{reference}</span>
                <span className="shrink-0 text-muted-foreground">{verse.translation}</span>
                <span className="ml-auto shrink-0 tabular-nums">
                  {verse.people} {verse.people === 1 ? 'person' : 'people'}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </CardContent>
  </Card>
);

export default PopularVersesBoard;
