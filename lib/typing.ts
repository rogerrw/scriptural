export type Difficulty = 0 | 1 | 2 | 3 | 4 | 5;

export type Keystroke = { kind: 'insert'; char: string; t: number } | { kind: 'delete'; t: number };

export type RejectedWord = { readonly start: number; readonly end: number };

type AttemptFields = {
  verseText: string;
  typed: string;
  errorCount: number;
  keystrokes: readonly Keystroke[];
  rejectedWord: RejectedWord | null;
};

export type ApplyOptions = { readonly fillPunctuation: boolean };

export type WordToken = {
  readonly kind: 'word';
  readonly wordIndex: number;
  readonly start: number;
  readonly text: string;
  readonly hidden: boolean;
};

export type SpaceToken = { readonly kind: 'space'; readonly start: number };

export type PassageToken = WordToken | SpaceToken;

export type TypingAttempt = AttemptFields & { status: 'typing' };

export type FinishedAttempt = AttemptFields & { status: 'finished'; elapsedMs: number };

export type Attempt = TypingAttempt | FinishedAttempt;

export type TypingHistory = {
  meanCpm: number | null;
  bestGrade: number | null;
};

export type Score = {
  grade: number;
  errorCount: number;
  elapsedMs: number;
  cpm: number;
  difficulty: Difficulty;
};

export function startAttempt(verseText: string): TypingAttempt {
  return {
    status: 'typing',
    verseText,
    typed: '',
    errorCount: 0,
    keystrokes: [],
    rejectedWord: null,
  };
}

export function isPunctuation(char: string): boolean {
  return char.length === 1 && char !== ' ' && !/\p{L}/u.test(char) && !/\p{N}/u.test(char);
}

export function hideStride(tier: Difficulty): number | null {
  if (tier === 0) {
    return null;
  }
  return 6 - tier;
}

const WORDS_HIDDEN: Record<Difficulty, string> = {
  0: 'words hidden: None',
  1: 'words hidden: 20%',
  2: 'words hidden: 25%',
  3: 'words hidden: 33%',
  4: 'words hidden: 50%',
  5: 'words hidden: 100%',
};

export function wordsHiddenLabel(tier: Difficulty): string {
  return WORDS_HIDDEN[tier];
}

export function passageTokens(
  verseText: string,
  tier: Difficulty,
  offset = 0,
): readonly PassageToken[] {
  const stride = hideStride(tier);
  const tokens: PassageToken[] = [];
  let cursor = 0;
  let wordIndex = 0;
  while (cursor < verseText.length) {
    if (verseText[cursor] === ' ') {
      tokens.push({ kind: 'space', start: cursor });
      cursor += 1;
      continue;
    }
    const start = cursor;
    while (cursor < verseText.length && verseText[cursor] !== ' ') {
      cursor += 1;
    }
    wordIndex += 1;
    tokens.push({
      kind: 'word',
      wordIndex,
      start,
      text: verseText.slice(start, cursor),
      hidden: stride !== null && (wordIndex + offset) % stride === 0,
    });
  }
  return tokens;
}

function wordSpan(verseText: string, index: number): RejectedWord | null {
  if (index < 0 || index >= verseText.length || verseText[index] === ' ') {
    return null;
  }
  let start = index;
  while (start > 0 && verseText[start - 1] !== ' ') {
    start -= 1;
  }
  let end = index + 1;
  while (end < verseText.length && verseText[end] !== ' ') {
    end += 1;
  }
  return { start, end };
}

function insertChar(attempt: TypingAttempt, char: string, t: number): Attempt {
  const index = attempt.typed.length;
  const expected = attempt.verseText[index];
  const errorCount = charMatches(char, expected) ? attempt.errorCount : attempt.errorCount + 1;
  const typed = attempt.typed + char;
  const keystrokes = [...attempt.keystrokes, { kind: 'insert' as const, char, t }];
  if (typed.length < attempt.verseText.length) {
    return { ...attempt, typed, errorCount, keystrokes, rejectedWord: null };
  }
  return {
    status: 'finished',
    verseText: attempt.verseText,
    typed,
    errorCount,
    keystrokes,
    elapsedMs: t,
    rejectedWord: null,
  };
}

export function fillPendingPunctuation(attempt: Attempt, t: number): Attempt {
  let current = attempt;
  while (current.status === 'typing') {
    const expected = current.verseText[current.typed.length];
    if (expected === undefined || !isPunctuation(expected)) {
      return current;
    }
    current = insertChar(current, expected, t);
  }
  return current;
}

// The on-screen letters already treat case as the same character.
export function charMatches(typed: string, expected: string): boolean {
  return typed.toLowerCase() === expected.toLowerCase();
}

export function applyKeystroke(
  attempt: Attempt,
  keystroke: Keystroke,
  options: ApplyOptions = { fillPunctuation: false },
): Attempt {
  if (attempt.status === 'finished') {
    return attempt;
  }

  if (keystroke.kind === 'delete') {
    if (attempt.typed.length === 0) {
      return attempt;
    }
    const lastIndex = attempt.typed.length - 1;
    const removed = attempt.typed[lastIndex];
    const expected = attempt.verseText[lastIndex];
    const errorCount =
      expected !== undefined && charMatches(removed, expected)
        ? attempt.errorCount + 1
        : attempt.errorCount;
    return {
      ...attempt,
      typed: attempt.typed.slice(0, -1),
      errorCount,
      keystrokes: [...attempt.keystrokes, keystroke],
      rejectedWord: null,
    };
  }

  if (keystroke.char.length !== 1 || attempt.typed.length >= attempt.verseText.length) {
    return attempt;
  }

  let current: TypingAttempt = attempt;
  if (options.fillPunctuation) {
    const filled = fillPendingPunctuation(current, keystroke.t);
    if (filled.status === 'finished') {
      return filled;
    }
    if (filled.typed.length > current.typed.length && isPunctuation(keystroke.char)) {
      return filled;
    }
    current = filled;
  }

  if (current.typed.length >= current.verseText.length) {
    return current;
  }

  if (keystroke.char === ' ' && current.verseText[current.typed.length] !== ' ') {
    return { ...current, rejectedWord: wordSpan(current.verseText, current.typed.length) };
  }

  const inserted = insertChar(current, keystroke.char, keystroke.t);
  if (!options.fillPunctuation || inserted.status === 'finished') {
    return inserted;
  }
  return fillPendingPunctuation(inserted, keystroke.t);
}

export function parseKeystrokes(value: unknown): readonly Keystroke[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const keystrokes: Keystroke[] = [];
  for (const item of value) {
    if (item === null || typeof item !== 'object') {
      return null;
    }
    const row = item as { kind?: unknown; char?: unknown; t?: unknown };
    const t = row.t;
    if (typeof t !== 'number' || !Number.isInteger(t) || t < 0) {
      return null;
    }
    if (row.kind === 'insert' && typeof row.char === 'string' && row.char.length === 1) {
      keystrokes.push({ kind: 'insert', char: row.char, t });
      continue;
    }
    if (row.kind === 'delete') {
      keystrokes.push({ kind: 'delete', t });
      continue;
    }
    return null;
  }
  return keystrokes;
}

export function replayKeystrokes(
  verseText: string,
  keystrokes: readonly Keystroke[],
): FinishedAttempt | null {
  const attempt = keystrokes.reduce<Attempt>(
    (current, keystroke) => applyKeystroke(current, keystroke),
    startAttempt(verseText),
  );
  return attempt.status === 'finished' ? attempt : null;
}

export function difficultyFor(mastery: number): Difficulty {
  const step = Math.floor(mastery / 20);
  return Math.min(5, Math.max(0, step)) as Difficulty;
}

/**
 * Calculates the score for a finished attempt. THe mathematical formula is:
 *
 * score = accuracy + speed
 *
 * where:
 *
 * accuracy = (1 - errorCount / length) * 60
 * speed = 40 * (targetSeconds - elapsedSeconds) / targetSeconds
 *
 * @param attempt
 * @param history
 * @returns
 */
export function gradeAttempt(
  attempt: FinishedAttempt,
  history: TypingHistory,
  difficulty: Difficulty = difficultyFor(history.bestGrade ?? 0),
): Score {
  const length = attempt.verseText.length;
  const elapsedMs = attempt.elapsedMs;
  const cpm = length === 0 ? 0 : (length * 60000) / Math.max(elapsedMs, 1);

  if (length === 0) {
    return { grade: 0, errorCount: attempt.errorCount, elapsedMs, cpm: 0, difficulty };
  }

  const accuracy = Math.max(0, (1 - attempt.errorCount / length) * 60);
  const baseCpm = history.meanCpm ?? 250;
  const targetSeconds = (length / baseCpm) * 60 * (1 - 0.05 * difficulty);
  const elapsedSeconds = elapsedMs / 1000;
  let speed = 0;
  if (elapsedSeconds <= targetSeconds) {
    speed = 40;
  } else if (elapsedSeconds < targetSeconds * 2) {
    speed = (40 * (targetSeconds * 2 - elapsedSeconds)) / targetSeconds;
  }
  const grade = Math.min(100, Math.max(0, accuracy + speed));

  return {
    grade,
    errorCount: attempt.errorCount,
    elapsedMs,
    cpm,
    difficulty,
  };
}

export function toWpm(cpm: number): number {
  return cpm / 5;
}

export type AttemptSummary = {
  score: Score;
  wpm: number;
  mastery: number;
  globalCpm: number;
  translationCpm: number;
};
