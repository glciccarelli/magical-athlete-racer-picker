// ---------- My squad ----------
// A personal shortlist of racers, kept at hand for reference. It is saved on its own and
// has nothing to do with the game: it does not change the draft or the players' hands.
import {RACERS} from '../data/racers.js';
import {BY_ID, racerItem} from './cards.js';
import {t} from './i18n.js';
import {interactionsFor, knownRacers} from './logic.js';
import {loadSquad, saveSquad} from './storage.js';

const dialog = document.getElementById('squad');
const count = document.getElementById('squad-count');
let ids = knownRacers(loadSquad());

export function squadButton(id) {
  const added = ids.includes(id);
  return `<button class="btn sm${added ? '' : ' ghost'}" data-squad="${id}">${t(added ? 'squad.remove' : 'squad.add')}</button>`;
}

export function toggleSquad(id) {
  ids = ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id];
  saveSquad(ids);
  drawCount();
}

function drawCount() {
  count.hidden = !ids.length;
  count.textContent = ids.length;
}

function draw() {
  const list = ids.length
    ? `<ul class="bibs">${ids.map(id => racerItem(BY_ID.get(id), interactionsFor(id, RACERS), squadButton(id))).join('')}</ul>`
    : `<div class="panel stack squad-empty"><p class="lead sm">${t('squad.empty')}</p><div><button class="btn go" id="squad-browse">${t('browse.open')}</button></div></div>`;
  dialog.innerHTML =
    `<header class="racers-head"><div class="racers-title"><h2 id="squad-title" tabindex="-1">${t('squad.open')}</h2>` +
    `<span class="racers-count" role="status">${ids.length ? t('browse.count', {n: ids.length}) : ''}</span>` +
    `<button class="btn sm" id="squad-close">${t('browse.close')}</button></div></header>` +
    `<div class="racers-list">${list}</div>`;
}

export function bindSquad(openButton, openBrowser) {
  openButton.addEventListener('click', () => {
    draw();
    dialog.showModal();
  });
  dialog.addEventListener('click', e => {
    const id = e.target.closest('[data-squad]')?.dataset.squad;
    if (id) {
      const scroll = dialog.querySelector('.racers-list').scrollTop;
      const next = ids[ids.indexOf(id) + 1] ?? ids[ids.indexOf(id) - 1];
      toggleSquad(id);
      draw();
      dialog.querySelector('.racers-list').scrollTop = scroll;
      // The button that had the focus is gone: move on to a neighbour.
      (dialog.querySelector(`[data-squad="${next}"]`) || dialog.querySelector('#squad-browse')).focus({preventScroll: true});
    } else if (e.target.closest('#squad-browse')) {
      dialog.close();
      openBrowser();
    } else if (e.target === dialog || e.target.closest('#squad-close')) {
      dialog.close(); // the dialog itself is only hit when clicking the backdrop
    }
  });
  drawCount();
}
