// ---------- Pure logic (no DOM) ----------
import {INTERACTIONS} from '../data/interactions.js';
import {RACERS} from '../data/racers.js';

export const STATE_VERSION = 2;
export const MAX_PLAYERS = 500;
export const PHASES = ['setup', 'order', 'draft', 'game'];
// The base game is always in play; the rest is optional.
export const OPTIONAL_SETS = ['second-wind', 'extra-mile'];

const RACER_IDS = new Set(RACERS.map(r => r.id));

export function defaultState() {
  return {
    version: STATE_VERSION,
    phase: 'setup',
    setup: {
      count: 4, names: [], sets: {'second-wind': false, 'extra-mile': false}, custom: '',
      double: false, doubleAuto: true, races: 4, racesAuto: true, mode: 'seat',
    },
    racers: [], players: [], order: [], perRace: 1, races: 4,
    draft: null, history: [], game: null,
  };
}

// ---------- Saved state: validation and migration ----------
const isInt = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const isObject = x => typeof x === 'object' && x !== null && !Array.isArray(x);

export function isValidState(s) {
  if (!isObject(s) || s.version !== STATE_VERSION || !PHASES.includes(s.phase)) return false;
  const c = s.setup;
  if (!isObject(c) || !isInt(c.count, 1, MAX_PLAYERS) || !Array.isArray(c.names) || !isObject(c.sets) ||
      typeof c.custom !== 'string' || !isInt(c.races, 1, Infinity) || !['seat', 'random'].includes(c.mode)) return false;
  if (s.phase === 'setup') return true;

  const {racers, players, order, draft, game} = s;
  if (![racers, players, order, s.history].every(Array.isArray)) return false;
  const isRacer = i => isInt(i, 0, racers.length - 1);
  const isPlayer = i => isInt(i, 0, players.length - 1);
  if (!racers.every(r => isObject(r) && (r.id ? RACER_IDS.has(r.id) : typeof r.name === 'string')) ||
      players.length < 2 || !players.every(p => isObject(p) && Array.isArray(p.hand) && p.hand.every(isRacer)) ||
      !order.length || !order.every(isPlayer) || !isInt(s.races, 1, Infinity) || !isInt(s.perRace, 1, 2)) return false;
  if (s.phase === 'draft') {
    return isObject(draft) && [draft.deck, draft.table, draft.seq].every(Array.isArray) && draft.deck.every(isRacer) &&
      draft.table.every(card => isObject(card) && isRacer(card.id) && (card.by === null || isPlayer(card.by))) &&
      draft.seq.every(isPlayer) && isInt(draft.pos, 0, draft.seq.length - 1);
  }
  if (s.phase === 'game') {
    return isObject(game) && isObject(game.shown) && isObject(game.used) && isInt(game.race, 1, s.races);
  }
  return true;
}

// Only the players are carried over from a v1 game.
export function migrateV1(old) {
  const s = defaultState();
  const c = old?.setup ?? {};
  if (isInt(c.count, 2, MAX_PLAYERS)) s.setup.count = c.count;
  if (Array.isArray(c.names)) {
    s.setup.names = c.names.slice(0, s.setup.count).map(n => (typeof n === 'string' ? n : ''));
  }
  return s;
}

// ---------- Table ----------
export function parseRoster(text) {
  return String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}

// Racers in play: {id} if it comes from a set, {name} if it was added by hand.
export function racerPool(setup) {
  return [
    ...RACERS.filter(r => r.set === 'base' || setup.sets[r.set]).map(r => ({id: r.id})),
    ...parseRoster(setup.custom).map(name => ({name})),
  ];
}

export function maxRaces(racers, players, perRace) {
  return Math.floor(racers / (players * perRace));
}

export function targetHand(s) {
  return s.races * s.perRace;
}

// A racer's interactions with others that are also in play; general ones first.
export function interactionsFor(id, racers) {
  const inPlay = new Set(racers.map(r => r.id));
  const list = INTERACTIONS.filter(x => x.racers.includes(id) && x.racers.every(r => inPlay.has(r)));
  return [...list.filter(x => x.general), ...list.filter(x => !x.general)];
}

export function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- Order ----------
export function beginOrder(s) {
  const c = s.setup;
  s.racers = racerPool(c);
  s.perRace = c.double ? 2 : 1;
  s.races = c.races;
  s.players = Array.from({length: c.count}, (_, i) => ({name: (c.names[i] || '').trim(), hand: [], score: 0}));
  const all = s.players.map((_, i) => i);
  s.order = c.mode === 'random' ? shuffle(all) : [all[Math.floor(Math.random() * all.length)]];
  s.draft = null;
  s.history = [];
  s.game = null;
  s.phase = 'order';
}

export function orderRemaining(s) {
  return s.players.map((_, i) => i).filter(i => !s.order.includes(i));
}

export function orderAdd(s, i) {
  if (s.order.includes(i)) return;
  s.order.push(i);
  const rest = orderRemaining(s);
  if (rest.length === 1) s.order.push(rest[0]);
}

export function orderUndo(s) {
  if (s.order.length <= 1) return;
  if (s.order.length === s.players.length) s.order.pop(); // the last one was added automatically
  if (s.order.length > 1) s.order.pop();
}

// ---------- Draft ----------
export function beginDraft(s) {
  s.draft = {deck: shuffle(s.racers.map((_, i) => i)), table: [], seq: [], pos: 0, round: 0};
  s.history = [];
  s.phase = 'draft';
  dealRound(s);
}

function dealRound(s) {
  const d = s.draft;
  const each = Math.min(2, targetHand(s) - s.players[0].hand.length);
  const open = Math.min(2 * s.players.length, d.deck.length);
  d.table = d.deck.splice(0, open).map(id => ({id, by: null}));
  d.seq = each === 2 ? [...s.order, ...s.order.slice().reverse()] : s.order.slice();
  d.pos = 0;
  d.round++;
}

export function pick(s, tableIdx) {
  const d = s.draft;
  const card = d.table[tableIdx];
  if (!card || card.by !== null || d.pos >= d.seq.length) return;
  s.history.push(JSON.stringify({draft: d, hands: s.players.map(p => p.hand)}));
  const player = d.seq[d.pos];
  card.by = player;
  s.players[player].hand.push(card.id);
  d.pos++;
  if (d.pos < d.seq.length) return;
  if (s.players[0].hand.length >= targetHand(s)) {
    s.phase = 'game';
    s.game = {race: 1, shown: {}, showAll: false, used: {}};
  } else {
    dealRound(s);
  }
}

export function undoPick(s) {
  if (!s.history.length) return;
  const {draft, hands} = JSON.parse(s.history.pop());
  s.draft = draft;
  hands.forEach((hand, i) => { s.players[i].hand = hand; });
  s.phase = 'draft';
  s.game = null;
}
