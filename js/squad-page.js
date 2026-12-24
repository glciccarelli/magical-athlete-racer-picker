// ---------- Page: one player's racers ----------
// Everything comes from the link except the points, which stay on this device: there is no
// server to send them to the main page.
import {RACERS} from '../data/racers.js';
import {BY_ID, cardBack, esc, racerFace, racerNotes} from './cards.js';
import {t} from './i18n.js';
import {parseSquadLink} from './links.js';
import {interactionsFor, isCardVisible} from './logic.js';
import {bindPage} from './page.js';
import {loadScore, saveScore} from './storage.js';

const {racers, unknown, playerName} = parseSquadLink(location.search);
const main = document.getElementById('content');
const view = {showAll: true, shown: {}, used: {}};
// Each hand keeps its own points, so a new game starts from zero.
const scoreKey = `${playerName}:${racers.join()}`;
let score = loadScore(scoreKey);

function card(id, slot) {
  const face = racerFace(BY_ID.get(id));
  if (!isCardVisible(view, id)) {
    const label = playerName ? t('game.hiddenLabel', {n: slot + 1, name: playerName}) : t('game.hidden');
    return `<li class="slot">${cardBack(face, `data-flip="${id}" aria-label="${esc(label)}"`)}</li>`;
  }
  return `<li class="slot"><button class="bib" data-flip="${id}" aria-pressed="true">${face}</button>${racerNotes(id, interactionsFor(id, RACERS))}</li>`;
}

function drawCards() {
  main.querySelector('#cards').innerHTML = racers.map(card).join('');
  main.querySelector('#show-all').textContent = t(view.showAll ? 'game.hideAll' : 'game.showAll');
}

function setScore(value) {
  score = Number(value) || 0;
  main.querySelector('#score').value = score;
  saveScore(scoreKey, score);
}

main.addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  const {flip, d} = button.dataset;
  if (flip) {
    view.shown[flip] = !view.shown[flip];
    drawCards();
    main.querySelector(`[data-flip="${flip}"]`).focus({preventScroll: true});
  } else if (d) {
    setScore(score + Number(d));
  } else if (button.id === 'show-all') {
    view.showAll = !view.showAll;
    view.shown = {};
    drawCards();
  }
});
main.addEventListener('change', e => {
  if (e.target.id === 'score') setScore(e.target.value);
});

bindPage(() => {
  const title = playerName ? t('shared.squad', {name: playerName}) : t('shared.squadPlain');
  document.title = `${title} · Magical Athlete`;
  if (!racers.length) {
    main.innerHTML = `<h2>${t('shared.emptyTitle')}</h2><div class="panel"><p class="lead sm">${t('shared.empty')}</p></div>`;
    return;
  }
  const name = esc(playerName);
  main.innerHTML =
    `<h2>${esc(title)}</h2>` +
    (unknown > 0 ? `<p class="sum bad">${t('shared.unknown', {n: unknown})}</p>` : '') +
    `<div class="panel shared-score"><div class="score"><b>${t('shared.points')}</b>` +
    `<button class="btn sm" data-d="-1" aria-label="${t('game.minus', {name})}">−1</button>` +
    `<input type="number" id="score" value="${score}" aria-label="${t('shared.points')}">` +
    `<button class="btn sm go" data-d="1" aria-label="${t('game.plus', {name})}">+1</button></div>` +
    `<p class="hint">${t('shared.pointsHint')}</p></div>` +
    '<div class="row"><button class="btn sm go" id="show-all"></button></div>' +
    '<ul class="bibs" id="cards"></ul>';
  drawCards();
});
