import test from 'node:test';
import assert from 'node:assert/strict';
import {RACERS} from '../data/racers.js';
import {setLang} from '../js/i18n.js';
import {draftLink, draftPosition, parseDraftLink, parseSquadLink, squadLink} from '../js/links.js';

const APP = 'https://example.com/magical-athlete-racer-picker/';

test('a draft link reads back the same racers and draft number', () => {
  const data = {racers: ['hare', 'huge-baby', 'box'], draft: 2, of: 2};
  const url = draftLink(APP, data);
  assert.equal(url, `${APP}drafted-racers/?racers=hare,huge-baby,box&draft=2&of=2`);
  assert.deepEqual(parseDraftLink(new URL(url).search), {...data, unknown: 0});
});

test('links do not depend on how the main page was opened', () => {
  for (const page of [APP, `${APP}index.html`, `${APP}?x=1#top`]) {
    assert.ok(draftLink(page, {racers: ['egg'], draft: 1, of: 1}).startsWith(`${APP}drafted-racers/?`));
  }
});

test('every racer id can travel in a link', () => {
  const racers = RACERS.map(r => r.id);
  assert.deepEqual(parseDraftLink(new URL(draftLink(APP, {racers, draft: 1, of: 1})).search).racers, racers);
});

test('broken links: unknown, repeated, retyped or missing racers and bad numbers', () => {
  assert.deepEqual(parseDraftLink('?racers=hare,nope,hare,Huge%20Baby,&draft=3&of=2'), {racers: ['hare', 'huge-baby'], unknown: 1, draft: null, of: null});
  for (const search of ['', '?racers=', '?racers=,,']) {
    assert.deepEqual(parseDraftLink(search), {racers: [], unknown: 0, draft: null, of: null});
  }
  assert.equal(parseDraftLink('?racers=egg&draft=1.5&of=x').draft, null);
});

test('the position of a draft is spelled out, last one included', () => {
  setLang('es');
  assert.equal(draftPosition(1, 2), 'Primero');
  assert.equal(draftPosition(2, 2), 'Segundo y último');
  assert.equal(draftPosition(2, 3), 'Segundo');
  assert.equal(draftPosition(1, 1), 'Único');
  assert.equal(draftPosition(11, 12), '');
  assert.equal(draftPosition(12, 12), 'Último');
});

test('a squad link reads back the same name and racers, whatever the name', () => {
  const racers = ['hare', 'egg'];
  assert.equal(squadLink(APP, {playerName: 'Ana', racers}), `${APP}squad/?playerName=Ana&racers=hare,egg`);
  for (const playerName of ['Jugador 1', 'José Ñandú', 'A&B=C?#/', '100% <b>+1</b>', '🍌 "x"']) {
    const {search} = new URL(squadLink(APP, {playerName, racers}));
    assert.deepEqual(parseSquadLink(search), {playerName, racers, unknown: 0});
  }
});

test('a squad link without a name or with a huge one still works', () => {
  assert.equal(parseSquadLink('?racers=egg').playerName, '');
  assert.equal(parseSquadLink(`?racers=egg&playerName=${'x'.repeat(500)}`).playerName.length, 60);
});
