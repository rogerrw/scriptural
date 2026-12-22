import type { PrismaClient } from '@prisma/client';
import { memberImageUrl } from './profile.ts';

export const LEADERBOARD_LIMIT = 10;

type LeaderboardDb = Pick<PrismaClient, '$queryRaw'>;

export type ExperienceLeader = {
  rank: number;
  id: string;
  username: string;
  image: string | null;
  experience: number;
};

export type ExperienceLeaders = {
  leaders: ExperienceLeader[];
  /** The viewer's own row when they are verified and rank below `leaders`. */
  viewer: ExperienceLeader | null;
};

export type PopularVerse = {
  book: string;
  chapter: number;
  startingVerse: number;
  endingVerse: number | null;
  translation: string;
  people: number;
};

// One statement ranks the leaders and the viewer, so both come from the same order.
export async function loadExperienceLeaders(
  db: LeaderboardDb,
  { viewerId, limit = LEADERBOARD_LIMIT }: { viewerId: string; limit?: number },
): Promise<ExperienceLeaders> {
  const rows = await db.$queryRaw<ExperienceLeader[]>`
    SELECT "rank", "id", "username", "image", "experience"
    FROM (
      SELECT
        (ROW_NUMBER() OVER (ORDER BY "experience" DESC, "created_at" ASC, "id" ASC))::int AS "rank",
        "id",
        "name" AS "username",
        "image",
        "experience"
      FROM "users"
      WHERE "email_verified" IS NOT NULL
    ) AS "ranked"
    WHERE "rank" <= ${limit} OR "id" = ${viewerId}
    ORDER BY "rank" ASC`;

  const ranked = rows.map((row) => ({ ...row, image: memberImageUrl(row.id, row.image) }));
  return {
    leaders: ranked.filter((row) => row.rank <= limit),
    viewer: ranked.find((row) => row.rank > limit) ?? null,
  };
}

// UserVerse has no unique key on a person and a reference, so people are counted, not rows.
export async function loadPopularVerses(
  db: LeaderboardDb,
  { limit = LEADERBOARD_LIMIT }: { limit?: number } = {},
): Promise<PopularVerse[]> {
  return db.$queryRaw<PopularVerse[]>`
    SELECT
      "book",
      "chapter",
      "startingVerse",
      "endingVerse",
      "translation",
      COUNT(DISTINCT "userId")::int AS "people"
    FROM "user_verses"
    WHERE EXISTS (
      SELECT 1 FROM "user_verse_reviews"
      WHERE "user_verse_reviews"."userVerseId" = "user_verses"."id"
        AND "user_verse_reviews"."reviewedAt" IS NOT NULL
    )
    GROUP BY "book", "chapter", "startingVerse", "endingVerse", "translation"
    ORDER BY
      "people" DESC,
      "book" ASC,
      "chapter" ASC,
      "startingVerse" ASC,
      "translation" ASC,
      "endingVerse" ASC NULLS FIRST
    LIMIT ${limit}`;
}
