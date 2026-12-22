// ---------- Racer browser ----------
// A dialog on top of the page. It never reads or writes the game state, so it can be
// opened at any point without affecting a game in progress.
import {RACERS} from '../data/racers.js';
import {SETS} from '../data/sets.js';
import {esc, racerFace, racerNotes} from './cards.js';
import {getLang, racerText, t} from './i18n.js';
import {interactionsFor} from './logic.js';
import {search} from './search.js';

const ALL = 'all';
const dialog = document.getElementById('racers');
let filter = ALL;
let query = '';
let drawnLang = null;

const inSet = set => (set === ALL ? RACERS : RACERS.filter(r => r.set === set));
const badge = set => (set.official ? '' : ` <span class="badge">${t('set.unofficial')}</span>`);

function racerItem(r) {
  return `<li class="slot"><article class="bib still">${racerFace(r)}</article>${racerNotes(r.id, interactionsFor(r.id, RACERS))}</li>`;
}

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
      `<section><h3>${t(`set.${set.id}`)}${badge(set)}</h3><ul class="bibs">${racers.map(racerItem).join('')}</ul></section>`).join('')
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

function refresh() {
  drawResults();
  dialog.querySelector('#racers-list').scrollTop = 0;
}

export function bindBrowser(openButton) {
  // Reopening keeps the search, the filter and the scroll position.
  openButton.addEventListener('click', () => {
    if (drawnLang !== getLang()) draw();
    dialog.showModal();
  });
  dialog.addEventListener('input', e => {
    if (e.target.id !== 'racers-search') return;
    query = e.target.value;
    refresh();
  });
  dialog.addEventListener('click', e => {
    const chosen = e.target.closest('[data-filter]');
    if (chosen) {
      filter = chosen.dataset.filter;
      refresh();
    } else if (e.target === dialog || e.target.closest('#racers-close')) {
      dialog.close(); // the dialog itself is only hit when clicking the backdrop
    }
  });
}
