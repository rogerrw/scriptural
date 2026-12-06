import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { accountDarkTheme, accountLightTheme, accountViewMode, themeMarkers } from './theme.ts';

test('a stored view mode is kept', () => {
  assert.equal(accountViewMode('light'), 'light');
  assert.equal(accountViewMode('dark'), 'dark');
});

test('a missing or unknown view mode falls back to dark', () => {
  assert.equal(accountViewMode(null), 'dark');
  assert.equal(accountViewMode(''), 'dark');
  assert.equal(accountViewMode('paper'), 'dark');
  assert.equal(accountViewMode('LIGHT'), 'dark');
});

test('a stored light theme is kept', () => {
  assert.equal(accountLightTheme('sumi-e'), 'sumi-e');
});

test('a missing or unknown light theme falls back to sumi-e', () => {
  assert.equal(accountLightTheme(null), 'sumi-e');
  assert.equal(accountLightTheme(''), 'sumi-e');
  assert.equal(accountLightTheme('dark'), 'sumi-e');
  assert.equal(accountLightTheme('paper'), 'sumi-e');
});

test('a stored dark theme is kept', () => {
  assert.equal(accountDarkTheme('dark'), 'dark');
});

test('a missing or unknown dark theme falls back to dark', () => {
  assert.equal(accountDarkTheme(null), 'dark');
  assert.equal(accountDarkTheme(''), 'dark');
  assert.equal(accountDarkTheme('paper'), 'dark');
});

test('light view mode marks the document for the sumi-e palette', () => {
  assert.deepEqual(themeMarkers('light'), { darkClass: false, dataMode: 'light' });
});

test('dark view mode marks the document for the slate palette', () => {
  assert.deepEqual(themeMarkers('dark'), { darkClass: true, dataMode: 'dark' });
});

function cssBlock(css: string, selectorIndex: number): string {
  const open = css.indexOf('{', selectorIndex);
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === '{') {
      depth += 1;
    }
    if (css[index] === '}') {
      depth -= 1;
      if (depth === 0) {
        return css.slice(open, index);
      }
    }
  }
  throw new Error('unbalanced css block');
}

test('sumi-e tokens live on :root and dark cards lift off the page', () => {
  const css = readFileSync(path.join(process.cwd(), 'app/ui/global.css'), 'utf8');
  const darkIndex = css.indexOf('.dark {');
  const rootIndex = css.lastIndexOf(':root {', darkIndex);
  const root = cssBlock(css, rootIndex);
  const dark = cssBlock(css, darkIndex);

  assert.ok(root.includes('--background: 38 30% 95%'));
  assert.ok(root.includes('--foreground: 28 18% 15%'));
  assert.ok(root.includes('--primary: 11 70% 39%'));
  assert.ok(root.includes('--heatmap-0: hsl(18 16% 88%)'));
  assert.ok(root.includes('--heatmap-3: hsl(11 70% 39%)'));
  assert.ok(root.includes('--heatmap-4: hsl(11 74% 27%)'));
  assert.ok(dark.includes('--background: 222.2 84% 4.9%'));
  assert.ok(dark.includes('--card: 222 40% 10%'));
});
