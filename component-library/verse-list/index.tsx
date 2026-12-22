import { Card, CardContent, CardHeader, CardTitle } from '@/component-library/card';
import type { VerseListRow } from '@/lib/profileMetrics';

const VerseList = ({
  title,
  verses,
}: {
  readonly title: string;
  readonly verses: readonly VerseListRow[];
}) => (
  <Card className="min-w-0 border-none bg-card text-card-foreground">
    <CardHeader>
      <CardTitle className="text-lg">{title}</CardTitle>
    </CardHeader>
    <CardContent>
      {verses.length === 0 ? (
        <p className="text-sm text-muted-foreground">No verses yet</p>
      ) : (
        <ol className="flex flex-col gap-4">
          {verses.map((verse) => (
            <li key={verse.id} className="min-w-0">
              <p className="break-words font-medium">
                {verse.reference}{' '}
                <span className="text-sm font-normal text-muted-foreground">
                  {verse.translation}
                </span>
              </p>
              <p className="text-sm text-muted-foreground">{verse.detail}</p>
            </li>
          ))}
        </ol>
      )}
    </CardContent>
  </Card>
);

export default VerseList;
