import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';

function game(count, {races = 4, double = false, mode = 'random', sets = {'second-wind': true, 'extra-mile': false}, custom = ''} = {}) {
  const s = L.defaultState();
  Object.assign(s.setup, {count, races, double, mode, sets, custom});
  L.beginOrder(s);
  return s;
}
function playDraft(s) {
  while (s.phase === 'draft') L.pick(s, s.draft.table.findIndex(c => c.by === null));
}

test('maxRaces', () => {
  assert.equal(L.maxRaces(36, 4, 1), 9);
  assert.equal(L.maxRaces(36, 3, 2), 6);
  assert.equal(L.maxRaces(3, 4, 1), 0);
});

test('parseRoster ignores blank lines and spaces', () => {
  assert.deepEqual(L.parseRoster(' A \n\n\r\nB'), ['A', 'B']);
});

test('seat order: the last player is added automatically and can be undone', () => {
  const s = game(3, {mode: 'seat'});
  assert.equal(s.order.length, 1);
  L.orderAdd(s, L.orderRemaining(s)[0]);
  assert.equal(s.order.length, 3);
  L.orderUndo(s);
  assert.equal(s.order.length, 1);
});

test('a round opens 2 x players racers and snakes', () => {
  const s = game(4);
  L.beginDraft(s);
  assert.equal(s.draft.table.length, 8);
  assert.deepEqual(s.draft.seq, [...s.order, ...[...s.order].reverse()]);
});

for (const [count, races, double] of [[2, 4, true], [3, 3, true], [4, 4, false], [5, 3, false], [9, 4, false]]) {
  test(`full draft: ${count} players, ${races} races${double ? ', double' : ''}`, () => {
    const s = game(count, {races, double});
    L.beginDraft(s);
    playDraft(s);
    assert.equal(s.phase, 'game');
    const hands = s.players.map(p => p.hand);
    assert.ok(hands.every(h => h.length === races * (double ? 2 : 1)));
    assert.equal(new Set(hands.flat()).size, hands.flat().length);
  });
}

test('the maximum number of races can always be dealt', () => {
  const s = game(4, {races: L.maxRaces(36, 4, 1), sets: {}});
  L.beginDraft(s);
  playDraft(s);
  assert.ok(s.players.every(p => p.hand.length === 9));
});

test('undo restores the previous state and a taken card cannot be picked', () => {
  const s = game(4);
  L.beginDraft(s);
  const before = JSON.stringify(s.draft);
  L.pick(s, 0);
  L.pick(s, 0);
  assert.equal(s.draft.pos, 1);
  L.undoPick(s);
  assert.equal(JSON.stringify(s.draft), before);
});

test('set selection: base is always in and the maximum is recalculated', () => {
  const pool = (sets, custom = '') => L.racerPool({sets, custom});
  const max = sets => L.maxRaces(pool(sets).length, 4, 1);
  assert.equal(pool({}).length, 36);
  assert.equal(pool({'second-wind': true}).length, 72);
  assert.equal(pool({'extra-mile': true}).length, 68);
  assert.equal(pool({'second-wind': true, 'extra-mile': true}).length, 104);
  assert.deepEqual([max({}), max({'second-wind': true}), max({'extra-mile': true})], [9, 18, 17]);
});

test('custom racers are added to the deck', () => {
  const pool = L.racerPool({sets: {}, custom: 'My dog\n\nMy cat'});
  assert.equal(pool.length, 38);
  assert.deepEqual(pool.slice(-2), [{name: 'My dog'}, {name: 'My cat'}]);
});

test('a v1 game keeps only the player count and names', () => {
  const v1 = {phase: 'game', setup: {count: 3, names: ['Ana', 'Beto', null, 'Extra'], roster: 'X', races: 9, racesAuto: false}, players: [{score: 5}]};
  const s = L.migrateV1(v1);
  const expected = L.defaultState();
  Object.assign(expected.setup, {count: 3, names: ['Ana', 'Beto', '']});
  assert.deepEqual(s, expected);
  assert.deepEqual(L.migrateV1({setup: {count: 'x', names: 7}}), L.defaultState());
});

test('interactions only with racers in play, general ones first', () => {
  const base = L.racerPool({sets: {}, custom: ''});
  const all = L.racerPool({sets: {'second-wind': true}, custom: ''});
  const inBase = L.interactionsFor('baba-yaga', base);
  const inAll = L.interactionsFor('baba-yaga', all);
  assert.ok(inBase[0].general);
  assert.ok(!inBase.some(x => x.racers.includes('kraken')));
  assert.ok(inAll.some(x => x.racers.includes('kraken')));
  assert.deepEqual(L.interactionsFor(undefined, [{name: 'Custom'}]), []);
});

test('isValidState accepts every real phase and rejects broken states', () => {
  const s = game(3, {races: 2});
  const roundTrip = x => JSON.parse(JSON.stringify(x));
  assert.ok(L.isValidState(L.defaultState()));
  assert.ok(L.isValidState(roundTrip(s)));
  L.beginDraft(s);
  L.pick(s, 0);
  assert.ok(L.isValidState(roundTrip(s)));
  const draft = roundTrip(s);
  playDraft(s);
  assert.ok(L.isValidState(roundTrip(s)));

  for (const bad of [null, undefined, 'x', {}, {phase: 'setup', setup: {}}, {...L.defaultState(), version: 1}]) {
    assert.equal(L.isValidState(bad), false);
  }
  assert.equal(L.isValidState({...draft, draft: null}), false);
  assert.equal(L.isValidState({...draft, order: [99]}), false);
  assert.equal(L.isValidState({...draft, racers: [{id: 'does-not-exist'}]}), false);
  assert.equal(L.isValidState({...roundTrip(s), game: null}), false);
});
