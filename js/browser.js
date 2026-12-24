// ---------- Racer browser ----------
// A dialog on top of the page. It never reads or writes the game state, so it can be
// opened at any point without affecting a game in progress.
import {RACERS} from '../data/racers.js';
import {SETS} from '../data/sets.js';
import {esc, racerItem} from './cards.js';
import {getLang, racerText, t} from './i18n.js';
import {interactionsFor} from './logic.js';
import {squadButton, toggleSquad} from './my-squad.js';
import {search} from './search.js';

const ALL = 'all';
const dialog = document.getElementById('racers');
let filter = ALL;
let query = '';
let drawnLang = null;

const inSet = set => (set === ALL ? RACERS : RACERS.filter(r => r.set === set));
const badge = set => (set.official ? '' : ` <span class="badge">${t('set.unofficial')}</span>`);

const item = r => racerItem(r, interactionsFor(r.id, RACERS), squadButton(r.id));

function drawResults() {
  const found = search(inSet(filter), query, r => {
    const {name, power, rule} = racerText(r);
    // The English name and power are searchable too, to look up a physical card.
    return [`${name} ${r.name}`, `${power} ${r.power}`, rule];
  });
  const groups = SETS.map(set => ({set, racers: found.filter(r => r.set === set.id)})).filter(g => g.racers.length);
  dialog.querySelector('#racers-count').textContent = t('browse.count', {n: found.length});
  dialog.querySelector('#racers-list').innerHTML = found.length
    ? groups.map(({set, racers}) =>
      `<section><h3>${t(`set.${set.id}`)}${badge(set)}</h3><ul class="bibs">${racers.map(item).join('')}</ul></section>`).join('')
    : `<p class="lead sm">${t('browse.empty', {query: esc(query)})}</p>`;
  for (const b of dialog.querySelectorAll('[data-filter]')) b.setAttribute('aria-pressed', b.dataset.filter === filter);
}

function draw() {
  const filterButton = (id, label) => `<button class="btn sm" data-filter="${id}">${label} (${inSet(id).length})</button>`;
  dialog.innerHTML =
    `<header class="racers-head"><div class="racers-title"><h2 id="racers-title">${t('browse.title')}</h2><span class="racers-count" id="racers-count" role="status"></span>` +
    `<button class="btn sm" id="racers-close">${t('browse.close')}</button></div>` +
    `<input type="search" id="racers-search" placeholder="${t('browse.search')}" aria-label="${t('browse.search')}" value="${esc(query)}" autocomplete="off">` +
    `<div class="row racers-filters" role="group" aria-label="${t('browse.filter')}">` +
    `${filterButton(ALL, t('browse.all'))}${SETS.map(set => filterButton(set.id, t(`set.${set.id}`))).join('')}</div></header>` +
    '<div class="racers-list" id="racers-list" tabindex="-1"></div>';
  drawnLang = getLang();
  drawResults();
}

// Redraws only the squad buttons, so the list keeps its place.
function drawSquadButton(button) {
  const focused = document.activeElement === button;
  const {squad} = button.dataset;
  button.outerHTML = squadButton(squad);
  if (focused) dialog.querySelector(`[data-squad="${squad}"]`).focus({preventScroll: true});
}

function refresh() {
  drawResults();
  dialog.querySelector('#racers-list').scrollTop = 0;
}

// Reopening keeps the search, the filter and the scroll position.
export function openBrowser() {
  if (drawnLang !== getLang()) draw();
  else dialog.querySelectorAll('[data-squad]').forEach(drawSquadButton);
  dialog.showModal();
}

export function bindBrowser(openButton) {
  openButton.addEventListener('click', openBrowser);
  dialog.addEventListener('input', e => {
    if (e.target.id !== 'racers-search') return;
    query = e.target.value;
    refresh();
  });
  dialog.addEventListener('click', e => {
    const chosen = e.target.closest('[data-filter]');
    const squad = e.target.closest('[data-squad]');
    if (squad) {
      toggleSquad(squad.dataset.squad);
      drawSquadButton(squad);
    } else if (chosen) {
      filter = chosen.dataset.filter;
      refresh();
    } else if (e.target === dialog || e.target.closest('#racers-close')) {
      dialog.close(); // the dialog itself is only hit when clicking the backdrop
    }
  });
}
