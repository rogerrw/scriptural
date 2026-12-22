-- CreateEnum
CREATE TYPE "XpEventKind" AS ENUM ('REVIEW', 'BACKFILL');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "caret_style" TEXT NOT NULL DEFAULT 'bar',
ADD COLUMN     "completion_effect" TEXT NOT NULL DEFAULT 'none',
ADD COLUMN     "first_character" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "profile_frame" TEXT NOT NULL DEFAULT 'none',
ADD COLUMN     "title" TEXT,
ADD COLUMN     "typing_font" TEXT NOT NULL DEFAULT 'mono';

-- AlterTable
ALTER TABLE "user_verse_reviews" ADD COLUMN     "first_character" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "recall" INTEGER,
ADD COLUMN     "typed_session_id" TEXT;

-- CreateTable
CREATE TABLE "xp_events" (
    "id" SERIAL NOT NULL,
    "user_id" TEXT NOT NULL,
    "review_id" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "kind" "XpEventKind" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "xp_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_achievements" (
    "user_id" TEXT NOT NULL,
    "achievement_id" TEXT NOT NULL,
    "earned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_achievements_pkey" PRIMARY KEY ("user_id","achievement_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "xp_events_review_id_key" ON "xp_events"("review_id");

-- CreateIndex
CREATE INDEX "xp_events_user_id_created_at_idx" ON "xp_events"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "user_verse_reviews_typed_session_id_idx" ON "user_verse_reviews"("typed_session_id");

-- AddForeignKey
ALTER TABLE "user_verse_reviews" ADD CONSTRAINT "user_verse_reviews_typed_session_id_fkey" FOREIGN KEY ("typed_session_id") REFERENCES "review_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "xp_events" ADD CONSTRAINT "xp_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "xp_events" ADD CONSTRAINT "xp_events_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "user_verse_reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

