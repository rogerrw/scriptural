import assert from 'node:assert/strict';
import test from 'node:test';
import { bibleBooks } from '../constants/bible.ts';
import { parseHolybooks } from './bibleSeed.ts';

function book(version: string | undefined, chapters: [string, string][][]) {
  return {
    version,
    text: chapters.map((verses) => ({ text: verses.map(([ID, text]) => ({ ID, text })) })),
  };
}

test('keeps ESV, KJV, and NASB and skips other versions', () => {
  const rows = parseHolybooks(
    [
      { code: 'GEN', json: book('ESV', [[['1', 'In the beginning']]]) },
      { code: 'GEN', json: book('ERV', [[['1', 'skipped']]]) },
      { code: 'GEN', json: book('KJV', [[['1', 'In the beginning God']]]) },
    ],
    bibleBooks,
  );
  assert.deepEqual(
    rows.map((row) => row.translationId),
    ['ESV', 'KJV'],
  );
});

test('numbers chapters by position and verses by ID, with book id from canonical order', () => {
  const rows = parseHolybooks(
    [
      {
        code: 'JHN',
        json: book('ESV', [
          [['1', 'a']],
          [
            ['1', 'b'],
            ['2', 'c'],
          ],
        ]),
      },
    ],
    bibleBooks,
  );
  assert.deepEqual(rows, [
    { bookId: 43, chapter: 1, verse: 1, translationId: 'ESV', text: 'a' },
    { bookId: 43, chapter: 2, verse: 1, translationId: 'ESV', text: 'b' },
    { bookId: 43, chapter: 2, verse: 2, translationId: 'ESV', text: 'c' },
  ]);
});

test('joins lines that share a verse ID with a space', () => {
  const rows = parseHolybooks(
    [
      {
        code: 'PSA',
        json: book('ESV', [
          [
            ['1', 'Blessed is the man'],
            ['1', 'who walks not'],
            ['1', ''],
          ],
        ]),
      },
    ],
    bibleBooks,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].text, 'Blessed is the man who walks not');
});

test('ignores a folder with no kept version, such as LKA', () => {
  const rows = parseHolybooks([{ code: 'LKA', json: book(undefined, [[['1', 'x']]]) }], bibleBooks);
  assert.deepEqual(rows, []);
});

test('throws on an unknown book code for a kept version', () => {
  assert.throws(
    () => parseHolybooks([{ code: 'XYZ', json: book('KJV', [[['1', 'x']]]) }], bibleBooks),
    /Unknown holybooks book code "XYZ"/,
  );
});
