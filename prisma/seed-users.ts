// Fills a development database with fake readers: users, verse sets, saved verses, and a
// review history that the app's own rules could have produced.
//
// Usage: npm run seed:users -- [--users 500] [--seed 1] [--sets 10] [--verses 10]
//
// Needs the Bible tables from `npm run seed`. Every fake user has an email ending in
// SEED_EMAIL_DOMAIN, and a re-run deletes those users and everything they own first.
// It refuses any database that is not on this machine unless SEED_USERS_ALLOW_REMOTE=1.
// Every fake user signs in with SEED_USERS_PASSWORD, by default "scriptural-seed".
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import bcrypt from 'bcryptjs';
import { Prisma, PrismaClient } from '@prisma/client';
import { timeZones } from '../constants/timeZones.ts';
import { experienceLevel } from '../lib/experience.ts';
import { nextReviewAt } from '../lib/nextReviewAt.ts';
import { difficultyFor } from '../lib/typing.ts';

const SEED_EMAIL_DOMAIN = 'seed.scriptural.test';
const DAY_MS = 86_400_000;
const CHUNK = 5000;

// ---------------------------------------------------------------------------
// Options and database guard

const { values: args } = parseArgs({
  options: {
    users: { type: 'string', default: '500' },
    seed: { type: 'string', default: '1' },
    sets: { type: 'string', default: '10' },
    verses: { type: 'string', default: '10' },
  },
});

function positiveInt(name: string, value: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new Error(`--${name} must be a positive integer`);
  }
  return parsed;
}

const USER_COUNT = positiveInt('users', args.users ?? '500');
const MEAN_SETS = positiveInt('sets', args.sets ?? '10');
const MEAN_VERSES_PER_SET = positiveInt('verses', args.verses ?? '10');
const SEED = positiveInt('seed', args.seed ?? '1');

const databaseUrl = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL;
if (!databaseUrl) throw new Error('Set POSTGRES_URL_NON_POOLING or POSTGRES_URL');
const databaseHost = new URL(databaseUrl).hostname;
if (
  !['localhost', '127.0.0.1', '::1', '[::1]'].includes(databaseHost) &&
  process.env.SEED_USERS_ALLOW_REMOTE !== '1'
) {
  throw new Error(
    `Refusing to seed fake users into ${databaseHost}. Set SEED_USERS_ALLOW_REMOTE=1 to allow it.`,
  );
}

// ---------------------------------------------------------------------------
// Seeded randomness, so the same --seed gives the same people

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = mulberry32(SEED);

function between(min: number, max: number): number {
  return min + random() * (max - min);
}

function intBetween(min: number, max: number): number {
  return Math.floor(between(min, max + 1));
}

function chance(probability: number): boolean {
  return random() < probability;
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(random() * items.length)];
}

function weightedPick<T>(entries: readonly (readonly [T, number])[]): T {
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;
  for (const [item, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return item;
  }
  return entries[entries.length - 1][0];
}

function normal(mean: number, deviation: number): number {
  const u = 1 - random();
  const v = random();
  return mean + deviation * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// A count near `mean`, at least 1, with the spread real people have.
function countNear(mean: number): number {
  return Math.max(1, Math.round(normal(mean, mean * 0.4)));
}

// ---------------------------------------------------------------------------
// Bible text

type PoolVerse = { verse: number; text: string };
// translation -> book name -> chapter -> verses in order
type VersePool = Map<string, Map<string, Map<number, PoolVerse[]>>>;

async function loadVersePool(prisma: PrismaClient): Promise<VersePool> {
  const books = await prisma.bibleBook.findMany({ select: { id: true, name: true } });
  const bookName = new Map(books.map((book) => [book.id, book.name]));
  const rows = await prisma.bibleVerse.findMany({
    select: { bookId: true, chapter: true, verse: true, translationId: true, text: true },
    orderBy: [{ translationId: 'asc' }, { bookId: 'asc' }, { chapter: 'asc' }, { verse: 'asc' }],
  });
  const pool: VersePool = new Map();
  for (const row of rows) {
    const name = bookName.get(row.bookId);
    if (!name || row.text.trim() === '') continue;
    const byBook = pool.get(row.translationId) ?? new Map();
    pool.set(row.translationId, byBook);
    const byChapter = byBook.get(name) ?? new Map();
    byBook.set(name, byChapter);
    const verses = byChapter.get(row.chapter) ?? [];
    byChapter.set(row.chapter, verses);
    verses.push({ verse: row.verse, text: row.text });
  }
  return pool;
}

// Books people memorize from most, with rough weights. Any other book can still appear.
const FAVORITE_BOOKS: readonly (readonly [string, number])[] = [
  ['Psalms', 14],
  ['John', 10],
  ['Romans', 9],
  ['Proverbs', 8],
  ['Matthew', 7],
  ['Philippians', 6],
  ['Ephesians', 6],
  ['Isaiah', 5],
  ['Genesis', 4],
  ['Hebrews', 4],
  ['1 Corinthians', 4],
  ['Galatians', 4],
  ['James', 4],
  ['Colossians', 3],
  ['1 John', 3],
  ['Luke', 3],
  ['2 Corinthians', 3],
  ['1 Peter', 3],
  ['Mark', 2],
  ['Joshua', 2],
  ['Deuteronomy', 2],
  ['Jeremiah', 2],
  ['2 Timothy', 2],
  ['Lamentations', 1],
  ['Micah', 1],
  ['Revelation', 1],
];

const SET_THEMES = [
  'Comfort',
  'Promises',
  'Morning verses',
  'Evening verses',
  'Anxiety',
  'Courage',
  'Gospel',
  'Prayer',
  'Wisdom',
  'Faithfulness',
  'Forgiveness',
  'Hope',
  'Peace',
  'Joy',
  'Identity in Christ',
  'Small group',
  'Sunday sermon',
  'Memory challenge',
  'Kids memory work',
  'Favorites',
  'Hard seasons',
  'Thanksgiving',
  'Advent',
  'Lent',
];

// ---------------------------------------------------------------------------
// People

type Profile = 'new' | 'dormant' | 'casual' | 'regular' | 'devoted';

const PROFILES: readonly (readonly [Profile, number])[] = [
  ['new', 8],
  ['dormant', 15],
  ['casual', 32],
  ['regular', 30],
  ['devoted', 15],
];

// Chance of practicing on a given day while the person is active.
const DAILY_ACTIVITY: Record<Profile, number> = {
  new: 0.7,
  dormant: 0.35,
  casual: 0.18,
  regular: 0.5,
  devoted: 0.88,
};

const FIRST_NAMES = [
  'grace',
  'john',
  'mary',
  'david',
  'ruth',
  'paul',
  'hannah',
  'samuel',
  'esther',
  'peter',
  'lydia',
  'james',
  'naomi',
  'caleb',
  'abigail',
  'micah',
  'leah',
  'noah',
  'priscilla',
  'eli',
  'joy',
  'luke',
  'anna',
  'silas',
  'faith',
  'isaac',
  'deborah',
  'jonah',
  'miriam',
  'timothy',
  'sarah',
  'andrew',
  'martha',
  'philip',
  'rebekah',
  'stephen',
  'chloe',
  'gideon',
  'phoebe',
  'josiah',
  'ada',
  'mateo',
  'mei',
  'kofi',
  'amara',
  'diego',
  'yuna',
  'ivan',
  'sofia',
  'ravi',
];

const SURNAMES = [
  'walker',
  'reed',
  'hart',
  'brooks',
  'stone',
  'fields',
  'rivers',
  'park',
  'kim',
  'nguyen',
  'okafor',
  'santos',
  'silva',
  'cohen',
  'patel',
  'mensah',
  'garcia',
  'lee',
  'chen',
  'adams',
  'baker',
  'carter',
  'ellis',
  'foster',
  'gray',
  'hughes',
  'irving',
  'jensen',
  'knox',
  'lowe',
];

type SeedVerse = {
  key: string;
  book: string;
  chapter: number;
  startingVerse: number;
  translation: string;
  verseText: string;
  words: number;
  createdAt: Date;
  // Simulated state, written onto UserVerse at the end
  reviews: number;
  lastReviewedAt: Date | null;
  mostRecentScore: number | null;
  highestScore: number | null;
  nextReviewAt: Date | null;
  // UserVerse.id, known once the row is written
  id?: number;
};

type SeedSet = { id: string; name: string; createdAt: Date; verseKeys: string[] };

type SeedReview = {
  verseKey: string;
  reviewSessionId: string;
  reviewedAt: Date;
  difficulty: number;
  grade: number;
  errorCount: number;
  elapsedMs: number;
  cpm: number;
};

type SeedSession = { id: string; planned: boolean; createdAt: Date; endedAt: Date };

type SeedUser = {
  id: string;
  name: string;
  email: string;
  profile: Profile;
  timezone: string;
  reviewLimit: number;
  createdAt: Date;
  activeUntil: Date;
  accuracy: number; // 0..1, how few mistakes this person makes on a new verse
  learningRate: number; // reviews it takes to know a verse well
  baseCpm: number;
  practiceHour: number;
  experience: number;
  verses: Map<string, SeedVerse>;
  sets: SeedSet[];
  sessions: SeedSession[];
  reviews: SeedReview[];
  viewMode: string;
  punctuationRequired: boolean;
};

function wordCount(text: string): number {
  return text.split(' ').filter((word) => word !== '').length;
}

function makeName(taken: Set<string>): string {
  const base = `${pick(FIRST_NAMES)}${pick(['', '_', '.'])}${pick(SURNAMES)}`;
  let name = base;
  for (let suffix = 2; taken.has(name); suffix += 1) name = `${base}${suffix}`;
  taken.add(name);
  return name;
}

function buildSets(user: SeedUser, pool: VersePool, translation: string): void {
  const books = [...pool.get(translation)!.keys()];
  const setCount = countNear(MEAN_SETS);
  const span = user.activeUntil.getTime() - user.createdAt.getTime();

  for (let index = 0; index < setCount; index += 1) {
    // The first set comes with signup. Later ones arrive while the person is active.
    const createdAt = new Date(
      user.createdAt.getTime() + (index === 0 ? 0 : random() * span * 0.9),
    );
    const setTranslation = chance(0.85) ? translation : pick([...pool.keys()]);
    const byBook = pool.get(setTranslation)!;
    const target = Math.min(30, countNear(MEAN_VERSES_PER_SET));
    const keys: string[] = [];
    const chapters: string[] = [];

    // Mostly short passages, so a set reads like what someone would actually memorize.
    let guard = 0;
    while (keys.length < target && guard < 50) {
      guard += 1;
      const book = chance(0.85) ? weightedPick(FAVORITE_BOOKS) : pick(books);
      const byChapter = byBook.get(book);
      if (!byChapter) continue;
      const chapter = pick([...byChapter.keys()]);
      const verses = byChapter.get(chapter)!;
      const runLength = Math.min(verses.length, target - keys.length, intBetween(1, 6));
      const start = intBetween(0, verses.length - runLength);
      for (const verse of verses.slice(start, start + runLength)) {
        const key = `${book}|${chapter}|${verse.verse}|${setTranslation}`;
        if (keys.includes(key)) continue;
        keys.push(key);
        const existing = user.verses.get(key);
        if (existing) {
          if (createdAt < existing.createdAt) existing.createdAt = createdAt;
          continue;
        }
        user.verses.set(key, {
          key,
          book,
          chapter,
          startingVerse: verse.verse,
          translation: setTranslation,
          verseText: verse.text,
          words: wordCount(verse.text),
          createdAt,
          reviews: 0,
          lastReviewedAt: null,
          mostRecentScore: null,
          highestScore: null,
          nextReviewAt: null,
        });
      }
      chapters.push(`${book} ${chapter}`);
    }

    const uniqueChapters = [...new Set(chapters)];
    const name = uniqueChapters.length === 1 && chance(0.7) ? uniqueChapters[0] : pick(SET_THEMES);
    user.sets.push({ id: randomUUID(), name, createdAt, verseKeys: keys });
  }
}

// One typed attempt: errors fall as the verse is learned and rise with hidden words.
function attempt(user: SeedUser, verse: SeedVerse, difficulty: number, at: Date): SeedReview {
  const mastery = 1 - Math.exp(-verse.reviews / user.learningRate);
  const errorShare = Math.min(
    1,
    (1 - user.accuracy) *
      (1 - 0.85 * mastery) *
      (1 + 0.18 * difficulty) *
      Math.exp(normal(0, 0.45)),
  );
  const maxErrors = verse.words * 2;
  const errorCount = Math.max(0, Math.min(maxErrors * 2, Math.round(maxErrors * errorShare)));
  const grade =
    verse.words === 0 ? 0 : Math.min(100, Math.max(0, (1 - errorCount / maxErrors) * 100));

  const speed =
    user.baseCpm * (1 + 0.25 * mastery) * (1 - 0.04 * difficulty) * Math.exp(normal(0, 0.12));
  const length = verse.verseText.length;
  const elapsedMs = Math.max(1000, Math.round((length * 60_000) / Math.max(speed, 30)));
  const cpm = (length * 60_000) / elapsedMs;

  return {
    verseKey: verse.key,
    reviewSessionId: '',
    reviewedAt: at,
    difficulty,
    grade,
    errorCount,
    elapsedMs,
    cpm,
  };
}

function remember(user: SeedUser, verse: SeedVerse, review: SeedReview): void {
  verse.reviews += 1;
  verse.lastReviewedAt = review.reviewedAt;
  verse.mostRecentScore = review.grade;
  verse.highestScore = Math.max(verse.highestScore ?? review.grade, review.grade);
  verse.nextReviewAt = nextReviewAt({
    grade: review.grade,
    now: review.reviewedAt,
    timeZone: user.timezone,
  });
  // Nothing in the app awards experience yet. Seed it from the work this person did.
  user.experience += Math.round(review.grade / 20) + review.difficulty;
}

// The Daily Review order from lib/dueVerses.ts: unseen first, then due before not due,
// then lowest highestScore, then soonest nextReviewAt.
function dailyPlan(user: SeedUser, now: Date): SeedVerse[] {
  const available = [...user.verses.values()].filter((verse) => verse.createdAt <= now);
  const time = (verse: SeedVerse) => verse.nextReviewAt?.getTime() ?? -Infinity;
  available.sort((a, b) => {
    const unseen = Number(a.lastReviewedAt !== null) - Number(b.lastReviewedAt !== null);
    if (unseen !== 0) return unseen;
    const due = Number(time(a) > now.getTime()) - Number(time(b) > now.getTime());
    if (due !== 0) return due;
    const score = (a.highestScore ?? 0) - (b.highestScore ?? 0);
    if (score !== 0) return score;
    return time(a) - time(b);
  });
  return available.slice(0, user.reviewLimit);
}

function setPlan(user: SeedUser, now: Date): SeedVerse[] {
  const sets = user.sets.filter((set) => set.createdAt <= now);
  if (sets.length === 0) return [];
  const set = pick(sets);
  return set.verseKeys
    .map((key) => user.verses.get(key)!)
    .filter((verse) => verse.createdAt <= now)
    .slice(0, user.reviewLimit);
}

function runSession(user: SeedUser, start: Date, planned: boolean): Date {
  const verses = planned ? dailyPlan(user, start) : setPlan(user, start);
  if (verses.length === 0) return start;
  // A Daily Review is sometimes left before the last verse.
  const finished = chance(0.9) ? verses.length : intBetween(1, verses.length);
  const session: SeedSession = { id: randomUUID(), planned, createdAt: start, endedAt: start };
  let clock = start.getTime() + intBetween(5_000, 30_000);

  for (const verse of verses.slice(0, finished)) {
    const difficulty = difficultyFor(verse.highestScore ?? 0);
    const review = attempt(user, verse, difficulty, new Date(clock));
    review.reviewedAt = new Date(clock + review.elapsedMs);
    review.reviewSessionId = session.id;
    remember(user, verse, review);
    user.reviews.push(review);
    clock = review.reviewedAt.getTime() + intBetween(4_000, 40_000);
  }
  session.endedAt = new Date(clock);
  if (planned) user.experience += 5;
  user.sessions.push(session);
  return session.endedAt;
}

function simulateHistory(user: SeedUser, now: Date): void {
  const activity = DAILY_ACTIVITY[user.profile];
  const firstDay = Math.floor(user.createdAt.getTime() / DAY_MS);
  const lastDay = Math.floor(Math.min(user.activeUntil.getTime(), now.getTime()) / DAY_MS);
  const moodPeriod = between(5, 9);

  for (let day = firstDay; day <= lastDay; day += 1) {
    // Busy weeks and quiet weeks, so the heatmap and streaks vary.
    const mood = Math.sin(day / moodPeriod) * 0.15;
    if (!chance(Math.min(0.97, Math.max(0, activity + mood)))) continue;

    const hour = user.practiceHour + normal(0, 1.5);
    let start = new Date(day * DAY_MS + hour * 3_600_000);
    if (start < user.createdAt) start = new Date(user.createdAt.getTime() + 60_000);
    // Leave today's evening alone so nothing is stamped in the future.
    if (start.getTime() > now.getTime() - 2 * 3_600_000) break;

    const end = runSession(user, start, chance(0.7));
    if (chance(user.profile === 'devoted' ? 0.35 : 0.1)) {
      runSession(user, new Date(end.getTime() + intBetween(60_000, 3_600_000)), false);
    }
  }
}

function makeUser(taken: Set<string>, now: Date, pool: VersePool): SeedUser {
  const profile = weightedPick(PROFILES);
  const ageDays = profile === 'new' ? between(1, 21) : between(30, 900);
  const createdAt = new Date(now.getTime() - ageDays * DAY_MS);
  const activeUntil =
    profile === 'dormant'
      ? new Date(createdAt.getTime() + between(7, Math.min(120, ageDays - 7)) * DAY_MS)
      : now;
  const name = makeName(taken);
  const translation = weightedPick([
    ['ESV', 55],
    ['KJV', 25],
    ['NASB', 20],
  ] as const);

  const user: SeedUser = {
    id: randomUUID(),
    name,
    email: `${name}@${SEED_EMAIL_DOMAIN}`,
    profile,
    timezone: chance(0.6)
      ? pick(['America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Europe/London'])
      : pick(timeZones),
    reviewLimit: weightedPick([
      [5, 15],
      [10, 45],
      [15, 20],
      [20, 12],
      [25, 8],
    ] as const),
    createdAt,
    activeUntil,
    accuracy: Math.min(0.98, Math.max(0.45, normal(0.8, 0.1))),
    learningRate: between(2, 7),
    baseCpm: Math.min(450, Math.max(90, normal(210, 60))),
    practiceHour: pick([6, 7, 8, 12, 19, 20, 21, 22]),
    experience: 0,
    verses: new Map(),
    sets: [],
    sessions: [],
    reviews: [],
    viewMode: chance(0.7) ? 'dark' : 'light',
    punctuationRequired: chance(0.8),
  };

  if (!pool.has(translation)) throw new Error(`No ${translation} verses. Run npm run seed first.`);
  buildSets(user, pool, translation);
  simulateHistory(user, now);
  return user;
}

// ---------------------------------------------------------------------------
// Writing

async function deleteSeedUsers(prisma: PrismaClient): Promise<number> {
  const where = { email: { endsWith: `@${SEED_EMAIL_DOMAIN}` } };
  const users = await prisma.user.findMany({ where, select: { id: true } });
  if (users.length === 0) return 0;
  const userId = { in: users.map((user) => user.id) };
  await prisma.$transaction([
    prisma.userVerseReview.deleteMany({ where: { reviewSession: { userId } } }),
    prisma.userVerseReview.deleteMany({ where: { userVerse: { userId } } }),
    prisma.reviewSession.deleteMany({ where: { userId } }),
    prisma.verseSetVerse.deleteMany({ where: { verseSet: { userId } } }),
    prisma.verseSetVerse.deleteMany({ where: { userVerse: { userId } } }),
    prisma.verseSet.deleteMany({ where: { userId } }),
    prisma.userVerse.deleteMany({ where: { userId } }),
    // Accounts and friendships cascade.
    prisma.user.deleteMany({ where: { id: userId } }),
  ]);
  return users.length;
}

async function inChunks<T>(rows: T[], write: (chunk: T[]) => Promise<unknown>): Promise<void> {
  for (let start = 0; start < rows.length; start += CHUNK) {
    await write(rows.slice(start, start + CHUNK));
  }
}

async function writeUser(prisma: PrismaClient, user: SeedUser, passwordHash: string) {
  await prisma.$transaction(
    async (tx) => {
      await tx.user.create({
        data: {
          id: user.id,
          email: user.email,
          name: user.name,
          password: passwordHash,
          emailVerified: user.createdAt,
          experience: user.experience,
          reviewLimit: user.reviewLimit,
          timezone: user.timezone,
          viewMode: user.viewMode,
          punctuationRequired: user.punctuationRequired,
          created_at: user.createdAt,
        },
      });

      const verses = [...user.verses.values()];
      const saved = await tx.userVerse.createManyAndReturn({
        data: verses.map((verse) => ({
          userId: user.id,
          book: verse.book,
          chapter: verse.chapter,
          startingVerse: verse.startingVerse,
          translation: verse.translation,
          verseText: verse.verseText,
          nextReviewAt: verse.nextReviewAt,
          lastReviewedAt: verse.lastReviewedAt,
          mostRecentScore: verse.mostRecentScore,
          highestScore: verse.highestScore,
          createdAt: verse.createdAt,
          updatedAt: verse.lastReviewedAt ?? verse.createdAt,
        })),
        select: { id: true, book: true, chapter: true, startingVerse: true, translation: true },
      });
      for (const row of saved) {
        const key = `${row.book}|${row.chapter}|${row.startingVerse}|${row.translation}`;
        user.verses.get(key)!.id = row.id;
      }

      await tx.verseSet.createMany({
        data: user.sets.map((set) => ({
          id: set.id,
          userId: user.id,
          name: set.name,
          createdAt: set.createdAt,
          updatedAt: set.createdAt,
        })),
      });
      await tx.verseSetVerse.createMany({
        data: user.sets.flatMap((set) =>
          set.verseKeys.map((key) => ({
            verseSetId: set.id,
            userVerseId: user.verses.get(key)!.id!,
            createdAt: set.createdAt,
            updatedAt: set.createdAt,
          })),
        ),
      });

      await inChunks(user.sessions, (chunk) =>
        tx.reviewSession.createMany({
          data: chunk.map((session) => ({
            id: session.id,
            userId: user.id,
            planned: session.planned,
            createdAt: session.createdAt,
            endedAt: session.endedAt,
            updatedAt: session.endedAt,
          })),
        }),
      );
      // Keystrokes stay null: a summary is only rebuilt for the attempt just finished.
      await inChunks(user.reviews, (chunk) =>
        tx.userVerseReview.createMany({
          data: chunk.map((review) => ({
            attemptId: randomUUID(),
            userVerseId: user.verses.get(review.verseKey)!.id!,
            reviewSessionId: review.reviewSessionId,
            reviewedAt: review.reviewedAt,
            difficulty: review.difficulty,
            grade: review.grade,
            errorCount: review.errorCount,
            elapsedMs: review.elapsedMs,
            cpm: review.cpm,
            createdAt: review.reviewedAt,
            updatedAt: review.reviewedAt,
          })),
        }),
      );
    },
    {
      timeout: 120_000,
      maxWait: 30_000,
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    },
  );
}

async function main() {
  const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
  try {
    const pool = await loadVersePool(prisma);
    if (pool.size === 0) throw new Error('bible_verses is empty. Run npm run seed first.');

    const removed = await deleteSeedUsers(prisma);
    if (removed > 0) console.log(`Removed ${removed} earlier seed users`);

    const existingNames = await prisma.user.findMany({ select: { name: true } });
    const taken = new Set(existingNames.map((user) => user.name));
    const passwordHash = await bcrypt.hash(
      process.env.SEED_USERS_PASSWORD || 'scriptural-seed',
      10,
    );
    const now = new Date();

    const totals = { sets: 0, setVerses: 0, verses: 0, sessions: 0, reviews: 0 };
    const levels = new Map<number, number>();
    const profiles = new Map<Profile, number>();

    for (let index = 0; index < USER_COUNT; index += 1) {
      const user = makeUser(taken, now, pool);
      await writeUser(prisma, user, passwordHash);

      totals.sets += user.sets.length;
      totals.setVerses += user.sets.reduce((sum, set) => sum + set.verseKeys.length, 0);
      totals.verses += user.verses.size;
      totals.sessions += user.sessions.length;
      totals.reviews += user.reviews.length;
      const { level } = experienceLevel(user.experience);
      levels.set(level, (levels.get(level) ?? 0) + 1);
      profiles.set(user.profile, (profiles.get(user.profile) ?? 0) + 1);
      if ((index + 1) % 25 === 0 || index + 1 === USER_COUNT) {
        process.stdout.write(`\r${index + 1}/${USER_COUNT} users`);
      }
    }
    process.stdout.write('\n');

    const per = (value: number) => (value / USER_COUNT).toFixed(1);
    console.log(`Verse sets: ${totals.sets} (${per(totals.sets)} per user)`);
    console.log(
      `Set entries: ${totals.setVerses} (${(totals.setVerses / totals.sets).toFixed(1)} per set), ` +
        `${totals.verses} saved verses`,
    );
    console.log(`Review sessions: ${totals.sessions}, reviews: ${totals.reviews}`);
    console.log(
      'Profiles:',
      [...profiles].map(([profile, count]) => `${profile} ${count}`).join(', '),
    );
    console.log(
      'Levels:',
      [...levels]
        .sort(([a], [b]) => a - b)
        .map(([level, count]) => `L${level}×${count}`)
        .join(' '),
    );
    console.log(
      `Sign in as any <name>@${SEED_EMAIL_DOMAIN} with password ` +
        `${process.env.SEED_USERS_PASSWORD ? '$SEED_USERS_PASSWORD' : '"scriptural-seed"'}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
