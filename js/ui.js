// ---------- User interface ----------
import {RACERS} from '../data/racers.js';
import {SETS} from '../data/sets.js';
import {bindBrowser} from './browser.js';
import {BY_ID, esc, racerFace, racerNotes} from './cards.js';
import {LANGS, getLang, pickLang, racerText, setLang, t} from './i18n.js';
import {
  MAX_PLAYERS, PHASES, beginDraft, defaultState, interactionsFor, isCardVisible,
  maxRaces, minRacers, pick, racerPool, racersInPlay, startRound, targetHand, undoPick, undoStart,
} from './logic.js';
import {loadLang, loadState, loadTheme, saveLang, saveState, saveTheme} from './storage.js';
import {nextTheme, pickTheme} from './themes.js';

const PAWNS = ['#E23A2E', '#FFC72C', '#3CCB8F', '#FF8FC2', '#4FA3F7', '#FF8A2B', '#9B7BF2', '#B5DD4A'];

let state;
let noticeKey = null;

// ---------- Helpers ----------
const $ = id => document.getElementById(id);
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

// ---------- Cards ----------
const racerName = i => {
  const {id, name} = state.racers[i];
  return esc(id ? racerText(BY_ID.get(id)).name : name);
};

function cardFace(i, tag = '') {
  const {id} = state.racers[i];
  if (id) return racerFace(BY_ID.get(id), tag);
  return `<span class="band" style="--hue:${(i * 47 + 12) % 360}"><span class="num">${i + 1}</span></span>` +
    `<span class="body"><span class="nm">${racerName(i)}</span>${tag}</span>`;
}

function cardNotes(i) {
  const {id} = state.racers[i];
  return id ? racerNotes(id, interactionsFor(id, state.racers), `data-notes="${i}"`) : '';
}

// ---------- Main render ----------
// Selector used to find a control again after a re-render.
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
  const openNotes = [...document.querySelectorAll('.phase .notes[open]')].map(n => n.dataset.notes);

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
  ({setup: drawSetup, draft: renderDraft, game: renderGame})[state.phase]();

  const section = $(`p-${state.phase}`);
  for (const i of openNotes) {
    const notes = section.querySelector(`[data-notes="${i}"]`);
    if (notes) notes.open = true;
  }
  // Without this, keyboard users are sent back to the top of the page on every action.
  if (focused) {
    const target = phaseChanged ? null : document.querySelector(`${focused}:not(:disabled)`);
    (target || section.querySelector('h2')).focus({preventScroll: true});
  }
  if (phaseChanged) scrollTo(0, 0);
  save();
}

// ---------- 1 Table ----------
function drawSetup() {
  const c = state.setup;
  $('players-count').value = c.count;
  $('custom').value = c.custom;
  drawSets();
  drawNames();
  updateSetup();
  $('races').value = c.races;
}

function drawSets() {
  const {sets, excluded} = state.setup;
  const open = [...$('sets').querySelectorAll('details[open]')].map(d => d.dataset.picker);
  $('sets').innerHTML = SETS.map(({id, official}) => {
    const racers = RACERS.filter(r => r.set === id).map(r => {
      const text = racerText(r);
      return `<label><input type="checkbox" data-racer="${r.id}"${attr('checked', !excluded.includes(r.id))}>` +
        `<img src="${r.image}" alt="" loading="lazy" width="36" height="36"><span lang="${text.lang}">${esc(text.name)}</span></label>`;
    });
    return `<div class="set"><label class="check"><input type="checkbox" id="set-${id}"${attr('checked', sets[id])}>` +
      `<span><b>${t(`set.${id}`)}</b> · <span data-count="${id}"></span>${official ? '' : ` <span class="badge">${t('set.unofficial')}</span>`}` +
      `<br><span class="hint">${t(`set.${id}.hint`)}</span></span></label>` +
      `<details class="notes picker" data-picker="${id}"${attr('open', open.includes(id))}><summary>${t('setup.choose')}</summary>` +
      `<div class="row"><button class="btn sm" data-pick-all="${id}">${t('setup.chooseAll')}</button><button class="btn sm" data-pick-none="${id}">${t('setup.chooseNone')}</button></div>` +
      `<div class="picks">${racers.join('')}</div></details></div>`;
  }).join('');
}

// Takes racers out of the game or puts them back, without redrawing the list.
function setIncluded(ids, included) {
  const excluded = new Set(state.setup.excluded);
  for (const id of ids) {
    if (included) excluded.delete(id);
    else excluded.add(id);
    $('sets').querySelector(`[data-racer="${id}"]`).checked = included;
  }
  state.setup.excluded = [...excluded];
}

function onSetsChange(el) {
  if (el.dataset.racer) setIncluded([el.dataset.racer], el.checked);
  else state.setup.sets[el.id.slice('set-'.length)] = el.checked;
}

function drawNames() {
  const {count, names} = state.setup;
  $('names').innerHTML = Array.from({length: count}, (_, i) =>
    `<li><span class="seat">${i + 1}</span>` +
    `<input type="text" id="name-${i}" placeholder="${t('setup.playerName', {n: i + 1})}" aria-label="${t('setup.playerLabel', {n: i + 1})}"` +
    ` value="${esc(names[i] || '')}" style="--pc:${playerColor(i)}">` +
    `<button class="btn sm" id="up-${i}" data-move="-1" aria-label="${t('setup.moveUp', {n: i + 1})}"${attr('disabled', i === 0)}>↑</button>` +
    `<button class="btn sm" id="down-${i}" data-move="1" aria-label="${t('setup.moveDown', {n: i + 1})}"${attr('disabled', i === count - 1)}>↓</button></li>`).join('');
}

// Swaps two neighbours in the seating order and keeps focus on the player that moved.
function moveSeat(from, step) {
  const {names, count} = state.setup;
  const to = from + step;
  [names[from], names[to]] = [names[to] || '', names[from] || ''];
  drawNames();
  const atEdge = to === 0 || to === count - 1;
  $(`${(step < 0) === !atEdge ? 'up' : 'down'}-${to}`).focus();
  save();
}

function updateSetup() {
  const c = state.setup;
  if (c.doubleAuto) c.double = c.count <= 3;
  $('double').checked = c.double;
  const total = racerPool(c).length;
  const perRace = c.double ? 2 : 1;
  const max = maxRaces(total, c.count, perRace);
  const need = minRacers(c.races, c.count, perRace);
  for (const {id} of SETS) {
    const all = RACERS.filter(r => r.set === id).length;
    const inPlay = racersInPlay(c, id).length;
    $('sets').querySelector(`[data-count="${id}"]`).textContent =
      !c.sets[id] || inPlay === all ? t('browse.count', {n: all}) : t('setup.picked', {n: inPlay, total: all});
    $('sets').querySelector(`[data-picker="${id}"]`).hidden = !c.sets[id];
  }
  $('racers-min').textContent = t(perRace === 2 ? 'setup.minimumDouble' : 'setup.minimum', {need, races: c.races, count: c.count});
  if (document.activeElement !== $('races')) $('races').value = c.races;
  $('races').max = Math.max(1, max);
  $('roster-count').textContent = `(${total})`;
  $('races-max').textContent = max >= 1 ? t('setup.max', {max, count: c.count}) : '';

  const ok = total >= need && c.count >= 2;
  const n = c.races * perRace;
  let summary;
  if (c.count < 2) summary = t('setup.needPlayers');
  else if (!ok) summary = t('setup.notEnough', {n: need - total, need, total});
  else summary = t(perRace === 2 ? 'setup.summaryDouble' : 'setup.summary', {n, dealt: n * c.count, total});
  $('setup-sum').textContent = summary;
  $('setup-sum').classList.toggle('bad', !ok);
  $('start').disabled = !ok;
  save();
}

function bindSetup() {
  // Reads an integer >= 1 from a number field; ignores half-typed values.
  const onNumber = (id, apply) => $(id).addEventListener('input', e => {
    const n = parseInt(e.target.value, 10);
    if (n >= 1) { apply(n); updateSetup(); }
  });
  const on = (id, event, apply) => $(id).addEventListener(event, e => { apply(e.target); updateSetup(); });

  onNumber('players-count', n => { state.setup.count = Math.min(n, MAX_PLAYERS); drawNames(); });
  onNumber('races', n => { state.setup.races = n; });
  $('races').addEventListener('blur', () => { $('races').value = state.setup.races; });
  $('names').addEventListener('input', e => { state.setup.names[+e.target.id.split('-')[1]] = e.target.value; save(); });
  $('names').addEventListener('click', e => {
    const b = e.target.closest('[data-move]');
    if (b) moveSeat(+b.id.split('-')[1], +b.dataset.move);
  });
  on('custom', 'input', el => { state.setup.custom = el.value; });
  on('double', 'change', el => { state.setup.double = el.checked; state.setup.doubleAuto = false; });
  on('sets', 'change', onSetsChange);
  $('sets').addEventListener('click', e => {
    const {pickAll, pickNone} = e.target.dataset;
    const set = pickAll ?? pickNone;
    if (!set) return;
    setIncluded(RACERS.filter(r => r.set === set).map(r => r.id), pickAll !== undefined);
    updateSetup();
  });
  $('start').addEventListener('click', () => { beginDraft(state); render(); });
}

// ---------- 2 Draft ----------
function handsPanel() {
  const target = targetHand(state);
  const hands = state.players.map(({hand}, p) =>
    `<div class="hand"><b>${playerTag(p)} <span class="muted">${hand.length}/${target}</span></b>` +
    hand.map(i => `<span class="chip">${racerName(i)}</span>`).join('') + '</div>');
  return `<div class="panel hands">${hands.join('')}</div>`;
}

const totalRounds = () => Math.ceil(targetHand(state) / 2);

// Every round starts here: the seats are fixed, the starter is drawn or picked again.
function renderDraw() {
  const {draft: d, history, players} = state;
  $('p-draft').innerHTML =
    `<h2 tabindex="-1">${t('draw.title', {round: `<span>${d.round}</span>`, rounds: totalRounds()})}</h2>` +
    `<p class="lead sm">${t('draw.hint')}</p>` +
    `<div class="row">${button('draw', t('draw.go'), {cls: 'go'})}</div>` +
    `<p class="lead sm" id="choose-label">${t('draw.choose')}</p>` +
    `<ol class="order" aria-labelledby="choose-label">${players.map((_, p) =>
      `<li><button data-starter="${p}"><span class="pos">${p + 1}</span><span>${playerTag(p)}</span></button></li>`).join('')}</ol>` +
    '<div class="row">' +
    (history.length ? button('undo', t('draft.undo')) : button('draft-back', t('draw.back'), {cls: 'ghost'})) +
    '</div>' +
    (history.length ? handsPanel() : '');
}

function renderDraft() {
  const {draft: d, history} = state;
  if (d.starter === null) { renderDraw(); return; }
  const current = d.seq[d.pos];
  const seqClass = i => (i < d.pos ? 'done' : i === d.pos ? 'now' : '');
  const table = d.table.map((card, i) => {
    const taken = card.by !== null;
    const tag = taken ? `<span class="tag">${playerTag(card.by)}</span>` : '';
    return `<div class="slot"><button class="bib" data-pick="${i}"${attr('disabled', taken)}>${cardFace(card.id, tag)}</button>${cardNotes(card.id)}</div>`;
  });
  $('p-draft').innerHTML =
    `<div class="turn"><h2 tabindex="-1">${pawn(current, true)} ${t('draft.turn', {name: `<span>${playerName(current)}</span>`})}</h2>` +
    `<p class="lead sm">${t('draft.progress', {round: d.round, rounds: totalRounds(), name: playerName(d.starter), pick: d.pos + 1, picks: d.seq.length})}</p></div>` +
    `<ol class="seq">${d.seq.map((p, i) => `<li class="${seqClass(i)}">${playerTag(p)}</li>`).join('')}</ol>` +
    (d.pos === 0 ? `<div class="row">${button('undo-start', t('draft.changeStarter'), {cls: 'sm'})}</div>` : '') +
    `<div class="bibs">${table.join('')}</div>` +
    `<div class="row">${button('undo', t('draft.undo'), {disabled: !history.length})}<span class="onbg">${t('draft.deck', {n: d.deck.length})}</span></div>` +
    handsPanel();
}

function onDraftClick(b) {
  if (b.dataset.pick !== undefined) pick(state, +b.dataset.pick);
  else if (b.id === 'draw') startRound(state);
  else if (b.dataset.starter !== undefined) startRound(state, +b.dataset.starter);
  else if (b.id === 'undo-start') undoStart(state);
  else if (b.id === 'draft-back') state.phase = 'setup';
  else if (b.id === 'undo') undoPick(state);
  else return false;
  return true;
}

// ---------- 3 Races ----------
function podium() {
  const {players} = state;
  const rank = players.map((_, i) => i).sort((a, b) => players[b].score - players[a].score);
  return rank.map((p, n) => `<li><span class="medal">${n + 1}</span>${playerTag(p)} · ${esc(players[p].score)}</li>`).join('');
}

function gameCard(i, slot, owner) {
  const {race, used} = state.game;
  const ran = used[i];
  if (!isCardVisible(state.game, i)) {
    return `<div class="slot"><button class="bib back" data-flip="${i}" aria-pressed="false" aria-label="${t('game.hiddenLabel', {n: slot + 1, name: owner})}">` +
      // The real face is laid out but invisible, so the card keeps its size when flipped.
      `<span class="sizer" aria-hidden="true">${cardFace(i)}</span>` +
      `<span class="cover"><span class="num">?</span><span class="nm">${t('game.hidden')}</span></span></button></div>`;
  }
  const tag = ran ? `<span class="tag plain">${t('game.ran', {race: ran})}</span>` : '';
  // A card that has already raced always stays face up.
  const flip = ran ? 'aria-disabled="true"' : 'aria-pressed="true"';
  return `<div class="slot"><button class="bib${ran ? ' used' : ''}" data-flip="${i}" ${flip}>${cardFace(i, tag)}</button>` +
    `<button class="btn sm" data-use="${i}">${ran ? t('game.unuse') : t('game.use', {race})}</button>${cardNotes(i)}</div>`;
}

function renderGame() {
  const {game, players, races} = state;
  const panels = players.map(({hand, score}, p) => {
    const name = playerName(p);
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
  } else if (b.id === 'show-all') {
    g.showAll = !g.showAll;
    g.shown = {};
  } else if (b.id === 'back-draft') {
    undoPick(state);
  } else {
    return false;
  }
  return true;
}

// Only updates the podium: a full re-render here would swallow the click that blurred the field.
function onScoreChange(e) {
  if (!e.target.id.startsWith('score-')) return;
  const score = Number(e.target.value) || 0;
  state.players[+e.target.id.split('-')[1]].score = score;
  e.target.value = score;
  $('podium').innerHTML = podium();
  save();
}

// ---------- Language ----------
function applyLang(lang) {
  setLang(lang);
  document.documentElement.lang = lang;
  document.title = t('page.title');
  // These texts come from the project's own dictionaries, so they may contain <b> or <i>.
  for (const el of document.querySelectorAll('[data-i18n]')) el.innerHTML = t(el.dataset.i18n);
  $('lang').value = lang;
  labelThemeButton();
  showNotice(noticeKey);
}

function bindLang() {
  $('lang').innerHTML = Object.entries(LANGS).map(([code, {label}]) => `<option value="${code}" lang="${code}">${label}</option>`).join('');
  applyLang(pickLang(loadLang()));
  $('lang').addEventListener('change', e => {
    applyLang(e.target.value);
    saveLang(getLang());
    render();
  });
}

// ---------- Theme ----------
let theme;

function labelThemeButton() {
  const label = t('theme.change', {name: t(`theme.${theme}`)});
  $('theme').setAttribute('aria-label', label);
  $('theme').title = label;
}

function applyTheme(id) {
  theme = id;
  document.documentElement.dataset.theme = id;
  // Browsers on phones paint their own bar with this colour.
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue('--head').trim();
}

function bindTheme() {
  applyTheme(pickTheme(loadTheme()));
  $('theme').addEventListener('click', () => {
    applyTheme(nextTheme(theme));
    labelThemeButton();
    saveTheme(theme);
  });
}

// ---------- Startup ----------
function bindPhase(id, onClick) {
  $(id).addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b && !b.disabled && onClick(b)) render();
  });
}

// The header stays in view while scrolling. When its buttons wrap below the title only
// their row does, so CSS needs to know how much of the header can slide out and how tall the rest is.
function trackHeader() {
  const top = $('top');
  const title = top.querySelector('h1');
  const update = () => {
    const buttons = $('racers-open').offsetTop;
    const hidden = buttons >= title.offsetTop + title.offsetHeight ? buttons - 8 : 0;
    document.documentElement.style.setProperty('--top-hidden', `${hidden}px`);
    document.documentElement.style.setProperty('--top-stuck', `${top.offsetHeight - hidden}px`);
  };
  new ResizeObserver(update).observe(top);
  update();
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
  bindTheme();
  bindLang();
  bindSetup();
  bindPhase('p-draft', onDraftClick);
  bindPhase('p-game', onGameClick);
  $('p-game').addEventListener('change', onScoreChange);
  bindReset();
  bindBrowser($('racers-open'));
  trackHeader();
  $('notice-close').addEventListener('click', () => showNotice(null));
  showNotice(notice);
  render();
}
