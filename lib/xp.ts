// What one hidden-word tier is worth, from 0 (all visible) to 5 (all hidden).
const RECALL_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
const REPEAT_RATE = 0.2;
const TYPICAL_WORDS = 25;

export function wordCount(verseText: string): number {
  return verseText.split(' ').filter((word) => word.length > 0).length;
}

export function reviewXp(input: {
  readonly grade: number;
  readonly recall: number | null; // null when the words were shown
  readonly words: number;
  readonly full: boolean;
}): number {
  const tier = Math.min(5, Math.max(0, Math.trunc(input.recall ?? 0)));
  const length = Math.min(2, Math.max(0.5, input.words / TYPICAL_WORDS));
  const repeat = input.full ? 1 : REPEAT_RATE;
  return Math.round(input.grade * RECALL_RATES[tier] * length * repeat);
}

// A verse pays in full once per local day, and only when it was due or Daily
// Review chose it.
export function paysInFull(input: {
  readonly scoredToday: boolean;
  readonly planned: boolean;
  readonly nextReviewAt: Date | null;
  readonly now: Date;
}): boolean {
  if (input.scoredToday) {
    return false;
  }
  return (
    input.planned ||
    input.nextReviewAt === null ||
    input.nextReviewAt.getTime() <= input.now.getTime()
  );
}
