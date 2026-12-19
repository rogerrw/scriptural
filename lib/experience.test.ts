import assert from 'node:assert/strict';
import test from 'node:test';
import { experienceLevel } from './experience.ts';

test('levels follow the table in docs/prd/experience.md', () => {
  const rows = [
    [0, 1, 0, 100, 100],
    [99, 1, 99, 100, 1],
    [100, 2, 0, 200, 200],
    [299, 2, 199, 200, 1],
    [300, 3, 0, 300, 300],
  ];
  for (const [total, level, earned, size, remaining] of rows) {
    assert.deepEqual(experienceLevel(total), { level, earned, size, remaining }, `total ${total}`);
  }
});

test('a total that is not a non-negative integer is refused', () => {
  assert.throws(() => experienceLevel(-1));
  assert.throws(() => experienceLevel(1.5));
});
