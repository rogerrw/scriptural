export const RANKS = ['learning', 'familiar', 'strong', 'mastered'] as const;

export type Rank = (typeof RANKS)[number];

export const RANK_LABELS: Record<Rank, string> = {
  learning: 'Learning',
  familiar: 'Familiar',
  strong: 'Strong',
  mastered: 'Mastered',
};

const MASTERED_DAYS = 3;

export type RecallProof = {
  readonly grade: number;
  readonly recall: number;
  readonly day: string; // local date, yyyy-MM-dd
};

// Built from every review a verse has ever had, so a rank can only rise.
export function rankFor(proofs: readonly RecallProof[]): Rank {
  const hiddenDays = new Set(
    proofs.filter((proof) => proof.recall >= 5 && proof.grade >= 90).map((proof) => proof.day),
  );
  if (hiddenDays.size >= MASTERED_DAYS) {
    return 'mastered';
  }
  if (proofs.some((proof) => proof.recall >= 3 && proof.grade >= 90)) {
    return 'strong';
  }
  if (proofs.some((proof) => proof.recall >= 1 && proof.grade >= 80)) {
    return 'familiar';
  }
  return 'learning';
}
