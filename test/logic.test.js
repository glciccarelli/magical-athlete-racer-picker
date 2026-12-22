import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';

function game(count, {races = 4, double = false, mode = 'random', racers = 72} = {}) {
  const s = L.defaultState();
  Object.assign(s.setup, {count, races, double, mode, roster: L.numbered(racers)});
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

test('parseRoster ignora líneas vacías y espacios', () => {
  assert.deepEqual(L.parseRoster(' A \n\n\r\nB'), ['A', 'B']);
});

test('orden por asiento: el último se agrega solo y se deshace', () => {
  const s = game(3, {mode: 'seat'});
  assert.equal(s.order.length, 1);
  L.orderAdd(s, L.orderRemaining(s)[0]);
  assert.equal(s.order.length, 3);
  L.orderUndo(s);
  assert.equal(s.order.length, 1);
});

test('la ronda abre 2 x jugadores y va en serpiente', () => {
  const s = game(4);
  L.beginDraft(s);
  assert.equal(s.draft.table.length, 8);
  assert.deepEqual(s.draft.seq, [...s.order, ...[...s.order].reverse()]);
});

for (const [count, races, double] of [[2, 4, true], [3, 3, true], [4, 4, false], [5, 3, false], [9, 4, false]]) {
  test(`reparto completo: ${count} jugadores, ${races} carreras${double ? ', doble' : ''}`, () => {
    const s = game(count, {races, double});
    L.beginDraft(s);
    playDraft(s);
    assert.equal(s.phase, 'game');
    const hands = s.players.map(p => p.hand);
    assert.ok(hands.every(h => h.length === races * (double ? 2 : 1)));
    assert.equal(new Set(hands.flat()).size, hands.flat().length);
  });
}

test('el máximo de carreras siempre se puede repartir', () => {
  const s = game(4, {races: L.maxRaces(36, 4, 1), racers: 36});
  L.beginDraft(s);
  playDraft(s);
  assert.ok(s.players.every(p => p.hand.length === 9));
});

test('deshacer vuelve al estado anterior y una carta tomada no se elige', () => {
  const s = game(4);
  L.beginDraft(s);
  const before = JSON.stringify(s.draft);
  L.pick(s, 0);
  L.pick(s, 0);
  assert.equal(s.draft.pos, 1);
  L.undoPick(s);
  assert.equal(JSON.stringify(s.draft), before);
});
