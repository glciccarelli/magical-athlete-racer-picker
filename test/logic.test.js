import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';

function game(count, {races = 4, double = false, sets = {base: true, 'second-wind': true, 'extra-mile': false}} = {}) {
  const s = L.defaultState();
  Object.assign(s.setup, {count, races, double, sets});
  L.beginDraft(s);
  return s;
}
function playRound(s) {
  const {round} = s.draft;
  while (s.phase === 'draft' && s.draft.round === round) L.pick(s, s.draft.table.findIndex(c => c.by === null));
}
function playDraft(s) {
  while (s.phase === 'draft') {
    L.startRound(s);
    playRound(s);
  }
}

test('maxRaces', () => {
  assert.equal(L.maxRaces(36, 4, 1), 9);
  assert.equal(L.maxRaces(36, 3, 2), 6);
  assert.equal(L.maxRaces(3, 4, 1), 0);
});

test('the draw winner starts, then seating order wraps around and comes back', () => {
  const s = game(4);
  L.startRound(s, 2); // player 3 wins
  assert.deepEqual(s.draft.seq, [2, 3, 0, 1, 1, 0, 3, 2]);
  assert.equal(s.draft.table.length, 8);
});

test('every round waits for a new draw and keeps the same seating order', () => {
  const s = game(4);
  assert.equal(s.draft.starter, null);
  L.pick(s, 0);
  assert.equal(s.history.length, 0, 'nothing can be picked before the draw');
  L.startRound(s, 1);
  L.startRound(s, 3);
  assert.equal(s.draft.starter, 1, 'a round is drawn only once');
  playRound(s);
  assert.deepEqual([s.draft.round, s.draft.starter, s.draft.table.length], [2, null, 0]);
  L.startRound(s, 0);
  assert.deepEqual(s.draft.seq, [0, 1, 2, 3, 3, 2, 1, 0]);
});

test('the random draw can pick any player', () => {
  const starters = new Set(Array.from({length: 300}, () => {
    const s = game(4);
    L.startRound(s);
    return s.draft.starter;
  }));
  assert.deepEqual([...starters].sort(), [0, 1, 2, 3]);
});

test('players can pick the starter instead of drawing, in any round', () => {
  const s = game(4);
  L.startRound(s, 3);
  playRound(s);
  L.startRound(s, 3);
  assert.deepEqual([s.draft.round, s.draft.starter], [2, 3]);
  assert.deepEqual(s.draft.seq, [3, 0, 1, 2, 2, 1, 0, 3]);
});

test('the starter can be changed before the first pick, with the same racers', () => {
  const s = game(4);
  const deck = [...s.draft.deck];
  L.startRound(s, 1);
  const table = s.draft.table.map(c => c.id);
  L.undoStart(s);
  assert.deepEqual([s.draft.starter, s.draft.round, s.draft.deck], [null, 1, deck]);
  assert.ok(L.isValidState(s));
  L.startRound(s, 2);
  assert.deepEqual(s.draft.table.map(c => c.id), table);
  L.pick(s, 0);
  L.undoStart(s);
  assert.equal(s.draft.starter, 2, 'too late once someone has picked');
});

test('undo works across a round boundary', () => {
  const s = game(3);
  L.startRound(s, 0);
  playRound(s);
  L.undoPick(s);
  assert.deepEqual([s.draft.round, s.draft.starter, s.draft.pos], [1, 0, 5]);
});

for (const [count, races, double] of [[2, 4, true], [3, 3, true], [4, 4, false], [5, 3, false], [9, 4, false]]) {
  test(`full draft: ${count} players, ${races} races${double ? ', double' : ''}`, () => {
    const s = game(count, {races, double});
    playDraft(s);
    assert.equal(s.phase, 'game');
    const hands = s.players.map(p => p.hand);
    assert.ok(hands.every(h => h.length === races * (double ? 2 : 1)));
    assert.equal(new Set(hands.flat()).size, hands.flat().length);
  });
}

test('the maximum number of races can always be dealt', () => {
  const s = game(4, {races: L.maxRaces(36, 4, 1), sets: {base: true}});
  playDraft(s);
  assert.ok(s.players.every(p => p.hand.length === 9));
});

test('undo restores the previous state and a taken card cannot be picked', () => {
  const s = game(4);
  L.startRound(s);
  const before = JSON.stringify(s.draft);
  L.pick(s, 0);
  L.pick(s, 0);
  assert.equal(s.draft.pos, 1);
  L.undoPick(s);
  assert.equal(JSON.stringify(s.draft), before);
});

test('set selection: the pool and the maximum are recalculated', () => {
  const pool = sets => L.racerPool({sets: {base: true, ...sets}});
  const max = sets => L.maxRaces(pool(sets).length, 4, 1);
  assert.equal(pool({}).length, 36);
  assert.equal(pool({'second-wind': true}).length, 72);
  assert.equal(pool({'extra-mile': true}).length, 68);
  assert.equal(pool({'second-wind': true, 'extra-mile': true}).length, 104);
  assert.deepEqual([max({}), max({'second-wind': true}), max({'extra-mile': true})], [9, 18, 17]);
});

test('a game with hand-typed racers from an older version is recognised, not accepted', () => {
  const s = game(4);
  assert.equal(L.hasCustomRacers(s), false);
  s.racers.push({name: 'My dog'});
  assert.equal(L.isValidState(s), false);
  assert.equal(L.hasCustomRacers(s), true);
  assert.equal(L.hasCustomRacers(null), false);
});

test('an older game keeps only the player count and names', () => {
  const v1 = {phase: 'game', setup: {count: 3, names: ['Ana', 'Beto', null, 'Extra'], roster: 'X', races: 9, racesAuto: false}, players: [{score: 5}]};
  const s = L.migrateOld(v1);
  const expected = L.defaultState();
  Object.assign(expected.setup, {count: 3, names: ['Ana', 'Beto', '']});
  assert.deepEqual(s, expected);
  assert.deepEqual(L.migrateOld({setup: {count: 'x', names: 7}}), L.defaultState());
});

test('interactions only with racers in play, general ones first', () => {
  const base = L.racerPool({sets: {base: true}});
  const all = L.racerPool({sets: {base: true, 'second-wind': true}});
  const inBase = L.interactionsFor('baba-yaga', base);
  const inAll = L.interactionsFor('baba-yaga', all);
  assert.ok(inBase[0].general);
  assert.ok(!inBase.some(x => x.racers.includes('kraken')));
  assert.ok(inAll.some(x => x.racers.includes('kraken')));
});

test('isValidState accepts every real phase and rejects broken states', () => {
  const s = game(3, {races: 2});
  const roundTrip = x => JSON.parse(JSON.stringify(x));
  assert.ok(L.isValidState(L.defaultState()));
  assert.ok(L.isValidState(roundTrip(s)));
  L.startRound(s);
  L.pick(s, 0);
  assert.ok(L.isValidState(roundTrip(s)));
  const draft = roundTrip(s);
  playDraft(s);
  assert.ok(L.isValidState(roundTrip(s)));

  for (const bad of [null, undefined, 'x', {}, {phase: 'setup', setup: {}}, {...L.defaultState(), version: 1}]) {
    assert.equal(L.isValidState(bad), false);
  }
  assert.equal(L.isValidState({...draft, draft: null}), false);
  assert.equal(L.isValidState({...draft, draft: {...draft.draft, starter: 99}}), false);
  assert.equal(L.isValidState({...draft, racers: [{id: 'does-not-exist'}]}), false);
  assert.equal(L.isValidState({...roundTrip(s), game: null}), false);
});

test('racers start visible, single cards can be flipped, and used ones stay visible', () => {
  const s = game(4);
  playDraft(s);
  const g = s.game;
  const [a, b] = s.players[0].hand;
  assert.ok(s.players.flatMap(p => p.hand).every(i => L.isCardVisible(g, i)));
  g.shown[a] = true;
  assert.deepEqual([a, b].map(i => L.isCardVisible(g, i)), [false, true]);
  g.used[a] = 1;
  assert.ok(L.isCardVisible(g, a));
  Object.assign(g, {showAll: false, shown: {}, used: {}});
  assert.ok(!L.isCardVisible(g, b));
});

test('any set can be turned off, official ones included', () => {
  const pool = L.racerPool({sets: {base: false, 'second-wind': false, 'extra-mile': true}});
  assert.equal(pool.length, 32);
  assert.ok(!pool.some(r => r.id === 'alchemist'));
  assert.equal(L.racerPool({sets: {}}).length, 0);
});

test('single racers can be taken out of any set and are never dealt', () => {
  const s = L.defaultState();
  Object.assign(s.setup, {count: 4, races: 4, excluded: ['alchemist', 'banana', 'box']});
  assert.equal(L.racersInPlay(s.setup, 'base').length, 34);
  assert.equal(L.racersInPlay(s.setup, 'extra-mile').length, 0);
  L.beginDraft(s);
  assert.equal(s.racers.length, 34);
  assert.ok(!s.racers.some(r => s.setup.excluded.includes(r.id)));
});

test('the minimum is races x players, doubled with two racers per race', () => {
  assert.equal(L.minRacers(4, 4, 1), 16);
  assert.equal(L.minRacers(4, 3, 2), 24);
  const s = L.defaultState();
  const keep = new Set(L.racersInPlay(s.setup, 'base').slice(0, 16).map(r => r.id));
  s.setup.excluded = L.racersInPlay(s.setup, 'base').map(r => r.id).filter(id => !keep.has(id));
  L.beginDraft(s);
  playDraft(s);
  assert.deepEqual(s.players.map(p => p.hand.length), [4, 4, 4, 4], 'exactly the minimum can be dealt');
});

test('games saved before racers could be chosen keep the base game in play', () => {
  const s = L.defaultState();
  delete s.setup.sets.base;
  delete s.setup.excluded;
  assert.ok(L.isValidState(s));
  assert.equal(L.racerPool(L.withDefaults(s).setup).length, 36);
});

test('knownRacers drops unknown and repeated ids, and anything that is not a list', () => {
  assert.deepEqual(L.knownRacers(['hare', 'nope', 'egg', 'hare', null]), ['hare', 'egg']);
  for (const bad of [null, undefined, 'hare', {hare: 1}]) assert.deepEqual(L.knownRacers(bad), []);
});
