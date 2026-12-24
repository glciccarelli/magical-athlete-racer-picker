// ---------- Pure logic (no DOM) ----------
import {INTERACTIONS} from '../data/interactions.js';
import {RACERS} from '../data/racers.js';
import {SETS} from '../data/sets.js';

export const STATE_VERSION = 3;
export const MAX_PLAYERS = 500;
export const PHASES = ['setup', 'draft', 'game'];

const RACER_IDS = new Set(RACERS.map(r => r.id));

export function defaultState() {
  return {
    version: STATE_VERSION,
    phase: 'setup',
    setup: {
      count: 4, names: [], sets: Object.fromEntries(SETS.map(set => [set.id, set.on])), excluded: [],
      double: false, doubleAuto: true, races: 4,
    },
    racers: [], players: [], perRace: 1, races: 4,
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
      !Array.isArray(c.excluded ?? []) || !isInt(c.races, 1, Infinity)) return false;
  if (s.phase === 'setup') return true;

  const {racers, players, draft, game} = s;
  if (![racers, players, s.history].every(Array.isArray)) return false;
  const isRacer = i => isInt(i, 0, racers.length - 1);
  const isPlayer = i => isInt(i, 0, players.length - 1);
  if (!racers.every(r => isObject(r) && RACER_IDS.has(r.id)) ||
      players.length < 2 || !players.every(p => isObject(p) && Array.isArray(p.hand) && p.hand.every(isRacer)) ||
      !isInt(s.races, 1, Infinity) || !isInt(s.perRace, 1, 2)) return false;
  if (s.phase === 'draft') {
    if (!isObject(draft)) return false;
    const turnOk = draft.starter === null
      ? draft.pos === 0 && draft.seq?.length === 0
      : isPlayer(draft.starter) && isInt(draft.pos, 0, draft.seq?.length - 1);
    return turnOk && [draft.deck, draft.table, draft.seq].every(Array.isArray) && draft.deck.every(isRacer) &&
      draft.table.every(card => isObject(card) && isRacer(card.id) && (card.by === null || isPlayer(card.by))) &&
      draft.seq.every(isPlayer) && isInt(draft.round, 1, Infinity);
  }
  if (s.phase === 'game') {
    return isObject(game) && isObject(game.shown) && isObject(game.used) && isInt(game.race, 1, s.races);
  }
  return true;
}

// Older versions let players type in their own racers. They have a name but no id.
export function hasCustomRacers(s) {
  return Boolean(s?.setup) && Array.isArray(s.racers) && s.racers.some(r => isObject(r) && !r.id);
}

// Fills in setup options that did not exist yet when the game was saved.
export function withDefaults(s) {
  const {setup} = defaultState();
  return {...s, setup: {...setup, ...s.setup, sets: {...setup.sets, ...s.setup.sets}}};
}

// Only the players are carried over from a game saved by an older version.
export function migrateOld(old) {
  const s = defaultState();
  const c = old?.setup ?? {};
  if (isInt(c.count, 2, MAX_PLAYERS)) s.setup.count = c.count;
  if (Array.isArray(c.names)) {
    s.setup.names = c.names.slice(0, s.setup.count).map(n => (typeof n === 'string' ? n : ''));
  }
  return s;
}

// ---------- Table ----------
// Racers of a set that take part in the game: the set is on and they were not taken out.
export function racersInPlay(setup, setId) {
  if (!setup.sets[setId]) return [];
  const excluded = new Set(setup.excluded);
  return RACERS.filter(r => r.set === setId && !excluded.has(r.id));
}

export function racerPool(setup) {
  return SETS.flatMap(set => racersInPlay(setup, set.id)).map(r => ({id: r.id}));
}

// Everyone needs a racer for every race (two with double racers).
export function minRacers(races, players, perRace) {
  return races * players * perRace;
}

export function maxRaces(racers, players, perRace) {
  return Math.floor(racers / (players * perRace));
}

export function targetHand(s) {
  return s.races * s.perRace;
}

// Keeps the ids that exist, once each. For lists that come from storage or from a link.
export function knownRacers(ids) {
  return Array.isArray(ids) ? [...new Set(ids)].filter(id => RACER_IDS.has(id)) : [];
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

// ---------- Draft ----------
// Players are stored in seating order, which is chosen once. Every round gets a new starter,
// either drawn or picked by the players.
export function beginDraft(s) {
  const c = s.setup;
  s.racers = racerPool(c);
  s.perRace = c.double ? 2 : 1;
  s.races = c.races;
  s.players = Array.from({length: c.count}, (_, i) => ({name: (c.names[i] || '').trim(), hand: [], score: 0}));
  s.draft = {deck: shuffle(s.racers.map((_, i) => i)), round: 0};
  s.history = [];
  s.game = null;
  s.phase = 'draft';
  nextRound(s);
}

// A round waiting for its starter has no racers on the table yet.
const waitingRound = () => ({table: [], seq: [], pos: 0, starter: null});

function nextRound(s) {
  Object.assign(s.draft, waitingRound());
  s.draft.round++;
}

// Seats from the starter onwards, wrapping around the table.
export function seatsFrom(starter, count) {
  return Array.from({length: count}, (_, i) => (starter + i) % count);
}

// Without an explicit starter, one is drawn at random.
export function startRound(s, starter = Math.floor(Math.random() * s.players.length)) {
  const d = s.draft;
  if (d.starter !== null) return;
  const seats = seatsFrom(starter, s.players.length);
  const each = Math.min(2, targetHand(s) - s.players[0].hand.length);
  d.starter = starter;
  d.table = d.deck.splice(0, 2 * seats.length).map(id => ({id, by: null}));
  d.seq = each === 2 ? [...seats, ...seats.slice().reverse()] : seats;
}

// Goes back to choosing the starter, only before the first pick. The same racers go back on
// top of the deck, so this cannot be used to get different ones.
export function undoStart(s) {
  const d = s.draft;
  if (d.starter === null || d.pos > 0) return;
  d.deck.unshift(...d.table.map(card => card.id));
  Object.assign(d, waitingRound());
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
    s.game = {race: 1, shown: {}, showAll: true, used: {}};
  } else {
    nextRound(s);
  }
}

// `showAll` is how cards are shown by default; `shown` holds the ones flipped the other way.
// A racer that has already run is always visible.
export function isCardVisible(game, id) {
  return Boolean(game.used[id]) || game.showAll !== Boolean(game.shown[id]);
}

export function undoPick(s) {
  if (!s.history.length) return;
  const {draft, hands} = JSON.parse(s.history.pop());
  s.draft = draft;
  hands.forEach((hand, i) => { s.players[i].hand = hand; });
  s.phase = 'draft';
  s.game = null;
}
