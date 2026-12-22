import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {RACERS} from '../data/racers.js';
import {INTERACTIONS} from '../data/interactions.js';

const unique = list => new Set(list).size === list.length;

test('36 base, 36 Second Wind y 32 Extra Mile', () => {
  const count = set => RACERS.filter(r => r.set === set).length;
  assert.deepEqual(['base', 'second-wind', 'extra-mile'].map(count), [36, 36, 32]);
  assert.equal(RACERS.length, 104);
});

test('ids únicos, textos completos e imagen existente', () => {
  assert.ok(unique(RACERS.map(r => r.id)));
  for (const r of RACERS) {
    assert.match(r.id, /^[a-z0-9-]+$/);
    assert.ok(r.name && r.power && r.rule, r.id);
    assert.ok(existsSync(new URL(`../${r.image}`, import.meta.url)), r.image);
  }
});

test('las interacciones apuntan a corredores que existen', () => {
  const ids = new Set(RACERS.map(r => r.id));
  assert.ok(unique(INTERACTIONS.map(i => i.id)));
  for (const i of INTERACTIONS) {
    assert.ok(i.text && i.racers.length > 0, i.id);
    assert.ok(i.racers.every(r => ids.has(r)), i.id);
  }
});
