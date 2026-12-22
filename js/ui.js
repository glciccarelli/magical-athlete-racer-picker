// ---------- Interfaz ----------
import {RACERS} from '../data/racers.js';
import {LANGS, getLang, interactionText, pickLang, racerText, setLang, t} from './i18n.js';
import {
  MAX_PLAYERS, OPTIONAL_SETS, PHASES, beginDraft, beginOrder, defaultState, interactionsFor, maxRaces,
  orderAdd, orderRemaining, orderUndo, pick, racerPool, targetHand, undoPick,
} from './logic.js';
import {loadLang, loadState, saveLang, saveState} from './storage.js';

const PAWNS = ['#E23A2E', '#FFC72C', '#3CCB8F', '#FF8FC2', '#4FA3F7', '#FF8A2B', '#9B7BF2', '#B5DD4A'];
const BY_ID = new Map(RACERS.map(r => [r.id, r]));

let state;
let noticeKey = null;

// ---------- Ayudas ----------
const $ = id => document.getElementById(id);
const ESCAPES = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
const esc = text => String(text).replace(/[&<>"']/g, c => ESCAPES[c]);
const attr = (name, on) => (on ? ` ${name}` : '');

const playerColor = i => PAWNS[i % PAWNS.length];
const playerName = i => esc(state.players[i].name || t('setup.playerName', {n: i + 1}));
const playerTag = i => `${pawn(i)} ${playerName(i)}`;

function pawn(i, big = false) {
  return `<svg class="pawn${big ? ' big' : ''}" viewBox="0 0 20 26" aria-hidden="true" fill="${playerColor(i)}">` +
    '<path d="M3 25c0-7 3-11 7-11s7 4 7 11z"/><circle cx="10" cy="7.5" r="5.5"/></svg>';
}

function button(id, label, {cls = '', disabled = false} = {}) {
  return `<button class="btn ${cls}" id="${id}"${attr('disabled', disabled)}>${label}</button>`;
}

function showNotice(key) {
  noticeKey = key;
  $('notice').hidden = !key;
  $('notice-text').textContent = key ? t(key) : '';
}

function save() {
  const saved = saveState(state);
  if (!saved && noticeKey !== 'notice.saveFailed') showNotice('notice.saveFailed');
  else if (saved && noticeKey === 'notice.saveFailed') showNotice(null);
}

// ---------- Cartas ----------
const racerName = i => {
  const {id, name} = state.racers[i];
  return esc(id ? racerText(BY_ID.get(id)).name : name);
};

function cardFace(i, tag = '') {
  const r = BY_ID.get(state.racers[i].id);
  const text = r && racerText(r);
  const top = r
    ? `<span class="art"><img src="${r.image}" alt="${esc(t('card.art', {name: text.name}))}" loading="lazy" width="300" height="300"></span>`
    : `<span class="band" style="--hue:${(i * 47 + 12) % 360}"><span class="num">${i + 1}</span></span>`;
  const rule = r ? `<span class="power" lang="${text.lang}">${esc(text.power)}</span><span class="rule" lang="${text.lang}">${esc(text.rule)}</span>` : '';
  // El nombre original ayuda a encontrar la carta física en inglés.
  const original = r && text.name !== r.name ? `<span class="orig" lang="en">${esc(r.name)}</span>` : '';
  return `${top}<span class="body"><span class="nm">${racerName(i)}</span>${original}${tag}${rule}</span>`;
}

// Desplegable aparte: no puede ir adentro del botón de la carta.
function cardNotes(i) {
  const {id} = state.racers[i];
  const list = id ? interactionsFor(id, state.racers) : [];
  if (!list.length) return '';
  const items = list.map(x => {
    const names = x.racers.filter(r => r !== id).map(r => racerText(BY_ID.get(r)).name).join(', ');
    return `<li><b>${esc(x.general ? t('card.general') : t('card.with', {names}))}</b> ${esc(interactionText(x))}</li>`;
  });
  return `<details class="notes" data-notes="${i}"><summary>${t('card.notes', {n: list.length})}</summary><ul>${items.join('')}</ul></details>`;
}

// ---------- Dibujo general ----------
// Selector para reencontrar un control después de redibujar.
function controlSelector(el) {
  if (!el || el === document.body) return null;
  if (el.id) return `#${el.id}`;
  const data = Object.entries(el.dataset).map(([k, v]) => `[data-${k}="${v}"]`).join('');
  return data || null;
}

function render() {
  const visible = PHASES.find(p => !$(`p-${p}`).hidden);
  const phaseChanged = visible !== state.phase;
  const focused = controlSelector(document.activeElement);
  const openNotes = [...document.querySelectorAll('.notes[open]')].map(n => n.dataset.notes);

  for (const p of PHASES) {
    $(`p-${p}`).hidden = state.phase !== p;
    const step = document.querySelector(`[data-step="${p}"]`);
    step.classList.toggle('on', state.phase === p);
    if (state.phase === p) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  }
  $('reset-box').hidden = state.phase === 'setup';
  $('reset').hidden = false;
  $('reset-confirm').hidden = true;
  ({setup: drawSetup, order: renderOrder, draft: renderDraft, game: renderGame})[state.phase]();

  const section = $(`p-${state.phase}`);
  for (const i of openNotes) {
    const notes = section.querySelector(`[data-notes="${i}"]`);
    if (notes) notes.open = true;
  }
  // Sin esto, quien juega con teclado vuelve al principio de la página en cada toque.
  if (focused) {
    const target = phaseChanged ? null : document.querySelector(`${focused}:not(:disabled)`);
    (target || section.querySelector('h2')).focus({preventScroll: true});
  }
  if (phaseChanged) scrollTo(0, 0);
  save();
}

// ---------- 1 Mesa ----------
function drawSetup() {
  const c = state.setup;
  $('players-count').value = c.count;
  $('custom').value = c.custom;
  for (const set of OPTIONAL_SETS) $(`set-${set}`).checked = Boolean(c.sets[set]);
  $('mode-seat').checked = c.mode === 'seat';
  $('mode-random').checked = c.mode === 'random';
  drawNames();
  updateSetup();
  $('races').value = c.races;
}

function drawNames() {
  const {count, names} = state.setup;
  $('names').innerHTML = Array.from({length: count}, (_, i) =>
    `<input type="text" id="name-${i}" placeholder="${t('setup.playerName', {n: i + 1})}" aria-label="${t('setup.playerLabel', {n: i + 1})}"` +
    ` value="${esc(names[i] || '')}" style="--pc:${playerColor(i)}">`).join('');
}

function updateSetup() {
  const c = state.setup;
  if (c.doubleAuto) c.double = c.count <= 3;
  $('double').checked = c.double;
  const total = racerPool(c).length;
  const perRace = c.double ? 2 : 1;
  const max = maxRaces(total, c.count, perRace);
  if (c.racesAuto) c.races = Math.min(4, Math.max(1, max));
  if (max >= 1 && c.races > max) c.races = max;
  if (document.activeElement !== $('races')) $('races').value = c.races;
  $('races').max = Math.max(1, max);
  $('roster-count').textContent = `(${total})`;
  $('races-max').textContent = max >= 1 ? t('setup.max', {max, count: c.count}) : '';

  const ok = max >= 1 && c.count >= 2;
  const n = c.races * perRace;
  let summary;
  if (c.count < 2) summary = t('setup.needPlayers');
  else if (!ok) summary = t('setup.notEnough', {count: c.count, need: c.count * perRace, total});
  else summary = t(perRace === 2 ? 'setup.summaryDouble' : 'setup.summary', {n, dealt: n * c.count, total});
  $('setup-sum').textContent = summary;
  $('setup-sum').classList.toggle('bad', !ok);
  $('start').disabled = !ok;
  $('start').textContent = t(c.mode === 'random' ? 'setup.startRandom' : 'setup.startSeat');
  save();
}

function bindSetup() {
  // Lee un entero >= 1 de un campo numérico; ignora lo que está a medio escribir.
  const onNumber = (id, apply) => $(id).addEventListener('input', e => {
    const n = parseInt(e.target.value, 10);
    if (n >= 1) { apply(n); updateSetup(); }
  });
  const on = (id, event, apply) => $(id).addEventListener(event, e => { apply(e.target); updateSetup(); });

  onNumber('players-count', n => { state.setup.count = Math.min(n, MAX_PLAYERS); drawNames(); });
  onNumber('races', n => { state.setup.races = n; state.setup.racesAuto = false; });
  $('races').addEventListener('blur', () => { $('races').value = state.setup.races; });
  $('names').addEventListener('input', e => { state.setup.names[+e.target.id.split('-')[1]] = e.target.value; save(); });
  on('custom', 'input', el => { state.setup.custom = el.value; });
  on('double', 'change', el => { state.setup.double = el.checked; state.setup.doubleAuto = false; });
  on('mode-seat', 'change', () => { state.setup.mode = 'seat'; });
  on('mode-random', 'change', () => { state.setup.mode = 'random'; });
  for (const set of OPTIONAL_SETS) on(`set-${set}`, 'change', el => { state.setup.sets[set] = el.checked; });
  $('start').addEventListener('click', () => { beginOrder(state); render(); });
}

// ---------- 2 Orden ----------
function renderOrder() {
  const {order, players, racers, setup} = state;
  const rest = orderRemaining(state);
  const full = rest.length === 0;
  const first = playerName(order[0]);
  const last = playerName(order[order.length - 1]);
  const next = full
    ? `<p class="sum">${t('order.summary', {first, last, open: Math.min(2 * players.length, racers.length), n: targetHand(state)})}</p>`
    : `<div class="panel stack"><p class="lead sm">${t('order.next', {name: last})}</p><div class="row">` +
      rest.map(p => `<button class="btn" data-next="${p}">${playerTag(p)}</button>`).join('') + '</div></div>';
  $('p-order').innerHTML =
    `<h2 tabindex="-1">${t('order.title')}</h2>` +
    `<p class="lead">${t('order.first', {name: `<b>${first}</b>`})}</p>` +
    `<ol class="order">${order.map((p, i) => `<li><span class="pos">${i + 1}</span>${playerTag(p)}</li>`).join('')}</ol>` +
    next +
    '<div class="row">' +
    button('to-draft', t('order.toDraft'), {cls: 'go', disabled: !full}) +
    (setup.mode === 'seat' && order.length > 1 ? button('order-undo', t('order.undo')) : '') +
    button('order-again', t('order.again')) +
    button('order-back', t('order.back'), {cls: 'ghost'}) +
    '</div>';
}

function onOrderClick(b) {
  if (b.dataset.next !== undefined) orderAdd(state, +b.dataset.next);
  else if (b.id === 'order-undo') orderUndo(state);
  else if (b.id === 'order-again') beginOrder(state);
  else if (b.id === 'order-back') state.phase = 'setup';
  else if (b.id === 'to-draft') beginDraft(state);
  else return false;
  return true;
}

// ---------- 3 Reparto ----------
function renderDraft() {
  const {draft: d, history, order, players} = state;
  const target = targetHand(state);
  const current = d.seq[d.pos];
  const seqClass = i => (i < d.pos ? 'done' : i === d.pos ? 'now' : '');
  const table = d.table.map((card, i) => {
    const taken = card.by !== null;
    const tag = taken ? `<span class="tag">${playerTag(card.by)}</span>` : '';
    return `<div class="slot"><button class="bib" data-pick="${i}"${attr('disabled', taken)}>${cardFace(card.id, tag)}</button>${cardNotes(card.id)}</div>`;
  });
  const hands = order.map(p => {
    const {hand} = players[p];
    return `<div class="hand"><b>${playerTag(p)} <span class="muted">${hand.length}/${target}</span></b>` +
      hand.map(i => `<span class="chip">${racerName(i)}</span>`).join('') + '</div>';
  });
  $('p-draft').innerHTML =
    `<div class="turn"><h2 tabindex="-1">${pawn(current, true)} ${t('draft.turn', {name: `<span>${playerName(current)}</span>`})}</h2>` +
    `<p class="lead sm">${t('draft.progress', {round: d.round, rounds: Math.ceil(target / 2), pick: d.pos + 1, picks: d.seq.length})}</p></div>` +
    `<ol class="seq">${d.seq.map((p, i) => `<li class="${seqClass(i)}">${playerTag(p)}</li>`).join('')}</ol>` +
    `<div class="bibs">${table.join('')}</div>` +
    `<div class="row">${button('undo', t('draft.undo'), {disabled: !history.length})}<span class="onbg">${t('draft.deck', {n: d.deck.length})}</span></div>` +
    `<div class="panel hands">${hands.join('')}</div>`;
}

function onDraftClick(b) {
  if (b.dataset.pick !== undefined) pick(state, +b.dataset.pick);
  else if (b.id === 'undo') undoPick(state);
  else return false;
  return true;
}

// ---------- 4 Carreras ----------
function podium() {
  const {players} = state;
  const rank = players.map((_, i) => i).sort((a, b) => players[b].score - players[a].score);
  return rank.map((p, n) => `<li><span class="medal">${n + 1}</span>${playerTag(p)} · ${esc(players[p].score)}</li>`).join('');
}

function gameCard(i, slot, owner) {
  const {race, showAll, shown, used} = state.game;
  const ran = used[i];
  if (!showAll && !shown[i] && !ran) {
    return `<div class="slot"><button class="bib back" data-flip="${i}" aria-pressed="false" aria-label="${t('game.hiddenLabel', {n: slot + 1, name: owner})}">` +
      `<span class="num">?</span><span class="nm">${t('game.hidden')}</span></button></div>`;
  }
  const tag = ran ? `<span class="tag plain">${t('game.ran', {race: ran})}</span>` : '';
  // Una carta que ya corrió queda siempre a la vista.
  const flip = ran ? 'aria-disabled="true"' : 'aria-pressed="true"';
  return `<div class="slot"><button class="bib${ran ? ' used' : ''}" data-flip="${i}" ${flip}>${cardFace(i, tag)}</button>` +
    `<button class="btn sm" data-use="${i}">${ran ? t('game.unuse') : t('game.use', {race})}</button>${cardNotes(i)}</div>`;
}

function renderGame() {
  const {game, order, players, races} = state;
  const panels = order.map(p => {
    const name = playerName(p);
    const {hand, score} = players[p];
    return `<div class="panel player" style="--pc:${playerColor(p)}"><div class="player-head"><h3>${pawn(p, true)}${name}</h3><div class="score">` +
      `<button class="btn sm" data-score="${p}" data-d="-1" aria-label="${t('game.minus', {name})}">−1</button>` +
      `<input type="number" id="score-${p}" value="${esc(score)}" aria-label="${t('game.points', {name})}">` +
      `<button class="btn sm go" data-score="${p}" data-d="1" aria-label="${t('game.plus', {name})}">+1</button></div></div>` +
      `<div class="bibs">${hand.map((i, slot) => gameCard(i, slot, name)).join('')}</div></div>`;
  });
  $('p-game').innerHTML =
    `<div class="racebar"><h2 tabindex="-1">${t('game.title', {race: `<span>${game.race}</span>`, races})}</h2><div class="row">` +
    button('race-prev', t('game.prev'), {cls: 'sm', disabled: game.race <= 1}) +
    button('race-next', t('game.next'), {cls: 'sm', disabled: game.race >= races}) +
    button('show-all', t(game.showAll ? 'game.hideAll' : 'game.showAll'), {cls: 'sm go'}) +
    button('back-draft', t('game.back'), {cls: 'sm ghost'}) +
    `</div></div><ol class="podium" id="podium">${podium()}</ol>${panels.join('')}`;
}

function onGameClick(b) {
  const g = state.game;
  const {flip, use, score, d} = b.dataset;
  if (flip !== undefined) {
    if (g.used[flip]) return false;
    g.shown[flip] = !g.shown[flip];
    if (g.showAll) { g.showAll = false; g.shown = {}; }
  } else if (use !== undefined) {
    if (g.used[use]) delete g.used[use];
    else g.used[use] = g.race;
  } else if (score !== undefined) {
    state.players[+score].score = (Number(state.players[+score].score) || 0) + Number(d);
  } else if (b.id === 'race-prev') {
    g.race--;
  } else if (b.id === 'race-next') {
    g.race++;
    g.shown = {};
    g.showAll = false;
  } else if (b.id === 'show-all') {
    g.showAll = !g.showAll;
    if (!g.showAll) g.shown = {};
  } else if (b.id === 'back-draft') {
    undoPick(state);
  } else {
    return false;
  }
  return true;
}

// Solo actualiza el podio: redibujar todo acá se comería el clic que sacó el foco del campo.
function onScoreChange(e) {
  if (!e.target.id.startsWith('score-')) return;
  const score = Number(e.target.value) || 0;
  state.players[+e.target.id.split('-')[1]].score = score;
  e.target.value = score;
  $('podium').innerHTML = podium();
  save();
}

// ---------- Idioma ----------
function applyLang(lang) {
  setLang(lang);
  document.documentElement.lang = lang;
  document.title = t('page.title');
  // Los textos salen de los diccionarios del proyecto, por eso pueden traer <b> o <i>.
  for (const el of document.querySelectorAll('[data-i18n]')) el.innerHTML = t(el.dataset.i18n);
  $('lang').value = lang;
  showNotice(noticeKey);
}

function bindLang() {
  $('lang').innerHTML = Object.entries(LANGS).map(([code, {label}]) => `<option value="${code}" lang="${code}">${label}</option>`).join('');
  applyLang(pickLang(loadLang(), navigator.languages));
  $('lang').addEventListener('change', e => {
    applyLang(e.target.value);
    saveLang(getLang());
    render();
  });
}

// ---------- Arranque ----------
function bindPhase(id, onClick) {
  $(id).addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b && !b.disabled && onClick(b)) render();
  });
}

function bindReset() {
  const confirming = on => {
    $('reset').hidden = on;
    $('reset-confirm').hidden = !on;
    $(on ? 'reset-no' : 'reset').focus();
  };
  $('reset').addEventListener('click', () => confirming(true));
  $('reset-no').addEventListener('click', () => confirming(false));
  $('reset-yes').addEventListener('click', () => {
    state = {...defaultState(), setup: state.setup};
    render();
  });
}

export function start() {
  const {state: saved, notice} = loadState();
  state = saved || defaultState();
  bindLang();
  bindSetup();
  bindPhase('p-order', onOrderClick);
  bindPhase('p-draft', onDraftClick);
  bindPhase('p-game', onGameClick);
  $('p-game').addEventListener('change', onScoreChange);
  bindReset();
  $('notice-close').addEventListener('click', () => showNotice(null));
  showNotice(notice);
  render();
}
