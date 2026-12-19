export type AchievementFacts = {
  readonly reviewedVerses: number;
  readonly masteredVerses: number;
  readonly longestStreak: number;
  readonly perfectHidden: boolean;
  readonly chapterMastered: boolean;
  readonly testaments: number;
};

export type Achievement = {
  readonly id: string;
  readonly name: string; // also the profile title it grants
  readonly description: string;
  readonly earned: (facts: AchievementFacts) => boolean;
};

// Ids are stored in user_achievements and users.title. Do not rename one.
export const ACHIEVEMENTS: readonly Achievement[] = [
  {
    id: 'first-verse',
    name: 'Beginner',
    description: 'Review your first verse',
    earned: (facts) => facts.reviewedVerses >= 1,
  },
  {
    id: 'first-mastered',
    name: 'By Heart',
    description: 'Master your first verse',
    earned: (facts) => facts.masteredVerses >= 1,
  },
  {
    id: 'mastered-10',
    name: 'Scribe',
    description: 'Master 10 verses',
    earned: (facts) => facts.masteredVerses >= 10,
  },
  {
    id: 'mastered-50',
    name: 'Living Scroll',
    description: 'Master 50 verses',
    earned: (facts) => facts.masteredVerses >= 50,
  },
  {
    id: 'streak-7',
    name: 'Steady',
    description: 'Reach a 7-day streak',
    earned: (facts) => facts.longestStreak >= 7,
  },
  {
    id: 'streak-30',
    name: 'Faithful',
    description: 'Reach a 30-day streak',
    earned: (facts) => facts.longestStreak >= 30,
  },
  {
    id: 'streak-100',
    name: 'Unwavering',
    description: 'Reach a 100-day streak',
    earned: (facts) => facts.longestStreak >= 100,
  },
  {
    id: 'perfect-hidden',
    name: 'Word Perfect',
    description: 'Type a fully hidden verse with no errors',
    earned: (facts) => facts.perfectHidden,
  },
  {
    id: 'chapter-mastered',
    name: 'Chapter Keeper',
    description: 'Master every verse of a chapter',
    earned: (facts) => facts.chapterMastered,
  },
  {
    id: 'both-testaments',
    name: 'Old and New',
    description: 'Review verses from both testaments',
    earned: (facts) => facts.testaments >= 2,
  },
];

export function achievementById(id: string | null): Achievement | null {
  return ACHIEVEMENTS.find((achievement) => achievement.id === id) ?? null;
}

export function earnedAchievementIds(facts: AchievementFacts): string[] {
  return ACHIEVEMENTS.filter((achievement) => achievement.earned(facts)).map(({ id }) => id);
}
