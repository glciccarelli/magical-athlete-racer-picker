// ---------- Card markup shared by the game and the racer browser ----------
import {RACERS} from '../data/racers.js';
import {interactionText, racerText, t} from './i18n.js';

export const BY_ID = new Map(RACERS.map(r => [r.id, r]));

const ESCAPES = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
export const esc = text => String(text).replace(/[&<>"']/g, c => ESCAPES[c]);

export function racerFace(r, tag = '') {
  const text = racerText(r);
  // The original name helps find the physical English card.
  const original = text.name === r.name ? '' : `<span class="orig" lang="en">${esc(r.name)}</span>`;
  return `<span class="art"><img src="${r.image}" alt="${esc(t('card.art', {name: text.name}))}" loading="lazy" width="300" height="300"></span>` +
    `<span class="body"><span class="nm">${esc(text.name)}</span>${original}${tag}` +
    `<span class="power" lang="${text.lang}">${esc(text.power)}</span><span class="rule" lang="${text.lang}">${esc(text.rule)}</span></span>`;
}

// A face-down card. The real face is laid out but invisible, so the card keeps its size when flipped.
export function cardBack(face, attrs) {
  return `<button class="bib back" aria-pressed="false" ${attrs}><span class="sizer" aria-hidden="true">${face}</span>` +
    `<span class="cover"><span class="num">?</span><span class="nm">${t('game.hidden')}</span></span></button>`;
}

// A card that is only for reading, with an optional button below it.
export function racerItem(r, interactions, action = '') {
  return `<li class="slot"><article class="bib still">${racerFace(r)}</article>${action}${racerNotes(r.id, interactions)}</li>`;
}

// Kept outside the card: a <details> cannot be nested in a button.
export function racerNotes(id, interactions, attrs = '') {
  if (!interactions.length) return '';
  const items = interactions.map(x => {
    const names = x.racers.filter(r => r !== id).map(r => racerText(BY_ID.get(r)).name).join(', ');
    return `<li><b>${esc(x.general ? t('card.general') : t('card.with', {names}))}</b> ${esc(interactionText(x))}</li>`;
  });
  return `<details class="notes" ${attrs}><summary>${t('card.notes', {n: interactions.length})}</summary><ul>${items.join('')}</ul></details>`;
}
