import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { accountTheme, themeMarkers } from './theme.ts';

test('a stored theme id is kept', () => {
  assert.equal(accountTheme('dark'), 'dark');
  assert.equal(accountTheme('paper'), 'paper');
});

test('a missing or unknown theme falls back to dark', () => {
  assert.equal(accountTheme(null), 'dark');
  assert.equal(accountTheme(''), 'dark');
  assert.equal(accountTheme('light'), 'dark');
  assert.equal(accountTheme('DARK'), 'dark');
});

test('dark marks the document for the slate palette', () => {
  assert.deepEqual(themeMarkers('dark'), { darkClass: true, dataMode: 'dark' });
});

test('paper marks the document for the light palette', () => {
  assert.deepEqual(themeMarkers('paper'), { darkClass: false, dataMode: 'light' });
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

test('paper tokens live on :root and dark cards lift off the page', () => {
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
