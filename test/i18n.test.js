import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {INTERACTIONS} from '../data/interactions.js';
import {RACERS} from '../data/racers.js';
import {SETS} from '../data/sets.js';
import {LANGS, interactionText, pickLang, racerText, setLang, t} from '../js/i18n.js';

const PAGES = ['index.html', 'drafted-racers/index.html', 'squad/index.html'];
const official = RACERS.filter(r => r.set !== 'extra-mile');
const placeholders = text => [...new Set(text.match(/\{\w+\}/g))].sort();
const translations = Object.entries(LANGS).filter(([code]) => code !== 'en');

for (const [code, lang] of translations) {
  test(`${code}: has every key from en, with the same placeholders`, () => {
    for (const [key, text] of Object.entries(LANGS.en.ui)) {
      assert.ok(key in lang.ui, key);
      assert.deepEqual(placeholders(lang.ui[key]), placeholders(text), key);
    }
  });

  test(`${code}: translates the 72 official racers and none from Extra Mile`, () => {
    assert.deepEqual(Object.keys(lang.racers).sort(), official.map(r => r.id).sort());
    for (const [id, r] of Object.entries(lang.racers)) assert.ok(r.name && r.power && r.rule, id);
    assert.equal(new Set(Object.values(lang.racers).map(r => r.name)).size, official.length);
  });

  test(`${code}: translates every interaction`, () => {
    assert.deepEqual(Object.keys(lang.interactions).sort(), INTERACTIONS.map(x => x.id).sort());
  });

  test(`${code}: interactions call every racer by its current name`, () => {
    const names = RACERS.map(r => [r.name, lang.racers[r.id]?.name ?? r.name]);
    for (const x of INTERACTIONS) {
      for (const [name, translated] of names) {
        const named = new RegExp(`\\b${name.replaceAll('.', '\\.')}(?!\\w)`).test(x.text) && x.racers.some(id => RACERS.find(r => r.id === id).name === name);
        if (named) assert.ok(lang.interactions[x.id].includes(translated), `${x.id}: ${translated}`);
      }
    }
  });

  test(`${code}: rules keep the numbers of the original`, () => {
    const digits = text => (text.match(/\d+/g) || []).sort().join();
    for (const r of official) assert.equal(digits(lang.racers[r.id].rule), digits(r.rule), r.id);
  });
}

test('every set has a name and a hint', () => {
  for (const {id} of SETS) assert.ok(LANGS.en.ui[`set.${id}`] && LANGS.en.ui[`set.${id}.hint`], id);
});

test('every data-i18n key in the HTML exists', () => {
  const html = PAGES.map(f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n');
  const keys = [...html.matchAll(/data-i18n="([^"]+)"/g)].map(m => m[1]);
  assert.ok(keys.length > 20);
  for (const key of keys) assert.ok(key in LANGS.en.ui, key);
});

test('every key used in the interface exists', () => {
  const js = ['ui', 'cards', 'browser', 'my-squad', 'page', 'share', 'links', 'drafted-racers', 'squad-page'].map(f => readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')).join('\n');
  for (const [, key] of js.matchAll(/'((?:setup|set|theme|browse|squad|share|shared|draw|draft|game|card|notice|page)\.\w+)'/g)) assert.ok(key in LANGS.en.ui, key);
});

test('pickLang: saved choice, otherwise Spanish', () => {
  assert.equal(pickLang('en'), 'en');
  assert.equal(pickLang(null), 'es');
  assert.equal(pickLang('xx'), 'es');
});

test('static HTML is written in the default language', () => {
  const html = PAGES.map(f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n');
  for (const [, , key, text] of html.matchAll(/<(\w+)[^>]* data-i18n="([^"]+)">([\s\S]*?)<\/\1>/g)) {
    assert.equal(text, LANGS.es.ui[key], key);
  }
});

test('texts follow the language, Extra Mile always in English', () => {
  const box = RACERS.find(r => r.id === 'box');
  const hare = RACERS.find(r => r.id === 'hare');
  setLang('es');
  assert.equal(racerText(hare).name, 'Liebre');
  assert.deepEqual(racerText(box), {name: box.name, power: box.power, rule: box.rule, lang: 'en'});
  assert.notEqual(interactionText(INTERACTIONS[0]), INTERACTIONS[0].text);
  assert.match(t('setup.summary', {n: 1, dealt: 4, total: 36}), /1 corredor\./);
  setLang('en');
  assert.equal(racerText(hare).name, 'Hare');
  assert.equal(interactionText(INTERACTIONS[0]), INTERACTIONS[0].text);
});
