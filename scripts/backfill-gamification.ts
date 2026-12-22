// Credits reviews from before XP existed. Run once per database, after the
// gamification migration: node scripts/backfill-gamification.ts
// It reads POSTGRES_URL. A second run changes nothing.
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { backfillUser } from '../lib/backfill.ts';

const db = new PrismaClient();
try {
  const users = await db.user.findMany({ select: { id: true }, orderBy: { created_at: 'asc' } });
  let reviews = 0;
  let xp = 0;
  for (const { id } of users) {
    const result = await backfillUser(db, id, new Date());
    reviews += result.reviews;
    xp += result.xp;
  }
  console.log(`${users.length} accounts, ${reviews} past reviews, ${xp} XP`);
} finally {
  await db.$disconnect();
}
