import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize, search} from '../js/search.js';

const items = [
  ['Liebre Hare', 'Soberbia', 'Tengo +2 en mi movimiento principal'],
  ['Científico Espacial Rocket Scientist', 'Cataplum', 'Puedo duplicar la tirada'],
  ['Mago Magician', 'Puf', 'Puedo volver a tirar, como la liebre'],
];
const names = query => search(items, query, x => x).map(x => x[0].split(' ')[0]);

test('normalize drops accents and case', () => {
  assert.equal(normalize('CIENTÍFICO Ñandú'), 'cientifico nandu');
});

test('search ignores accents and case, in either language', () => {
  assert.deepEqual(names('cientifico'), ['Científico']);
  assert.deepEqual(names('ROCKET'), ['Científico']);
});

test('search looks in powers and rules, needs every word, and lists name matches first', () => {
  assert.deepEqual(names('cataplum'), ['Científico']);
  assert.deepEqual(names('puedo tirar'), ['Mago']);
  assert.deepEqual(search([...items].reverse(), 'liebre', x => x).map(x => x[0]), [items[0][0], items[2][0]]);
});

test('an empty query returns everything and no match returns nothing', () => {
  assert.equal(names('  ').length, 3);
  assert.deepEqual(names('zzz'), []);
});
