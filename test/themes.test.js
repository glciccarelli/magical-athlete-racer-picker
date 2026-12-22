import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LANGS} from '../js/i18n.js';
import {THEMES, nextTheme, pickTheme} from '../js/themes.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const colors = block => Object.fromEntries([...block.matchAll(/--([\w-]+):(#[0-9A-F]{6})/gi)].map(m => [m[1], m[2]]));
const root = colors(read('css/styles.css').match(/:root\{[^}]*\}/)[0]);
const blocks = [...read('css/themes.css').matchAll(/\[data-theme=([\w-]+)\](\{[^}]*\})/g)];
const themes = {[THEMES[0]]: root, ...Object.fromEntries(blocks.map(([, id, block]) => [id, {...root, ...colors(block)}]))};

const luminance = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('five themes that rotate back to the default', () => {
  assert.equal(THEMES.length, 5);
  assert.deepEqual(Object.keys(themes).sort(), [...THEMES].sort());
  let theme = THEMES[0];
  const seen = THEMES.map(() => (theme = nextTheme(theme)));
  assert.deepEqual(seen, [...THEMES.slice(1), THEMES[0]]);
});

test('an unknown or missing saved theme falls back to the default', () => {
  assert.equal(pickTheme('gloth'), 'gloth');
  for (const saved of [null, 'nope']) assert.equal(pickTheme(saved), THEMES[0]);
});

test('every theme has a name', () => {
  for (const id of THEMES) assert.ok(LANGS.en.ui[`theme.${id}`], id);
});

// [text, background, minimum ratio]. 4.5 is WCAG AA; 3 is AA for large or bold headings.
const PAIRS = [
  ['on-bg', 'bg', 4.5], ['bg-soft', 'bg', 4], ['paper', 'bg', 4.5], ['pop', 'bg', 3],
  ['ink', 'head', 4.5], ['ink', 'sun', 4.5], ['ink', 'mint', 4.5], ['ink', 'card', 4.5],
  ['muted', 'card', 4.5], ['hot', 'card', 4], ['paper', 'hot', 4], ['foot', 'ink', 4.5],
];
for (const [id, c] of Object.entries(themes)) {
  test(`${id}: texts are readable on their backgrounds`, () => {
    for (const [text, background, min] of PAIRS) {
      const ratio = contrast(c[text], c[background]);
      assert.ok(ratio >= min, `${text} on ${background}: ${ratio.toFixed(2)} < ${min}`);
    }
  });
}
