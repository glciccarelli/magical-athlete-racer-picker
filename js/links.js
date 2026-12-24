// ---------- Links to share racers (no DOM) ----------
// A link carries everything it needs: there is no server. Racers travel by id, which is the
// English name in lower case, so a link works in every language.
import {t} from './i18n.js';
import {knownRacers} from './logic.js';

const query = params => Object.entries(params).map(([key, value]) => `${key}=${value}`).join('&');

// `page` is the address of the main page. The trailing slash avoids a redirect.
export function draftLink(page, {racers, draft, of}) {
  return new URL(`drafted-racers/?${query({racers: racers.join(','), draft, of})}`, page).href;
}

export function squadLink(page, {playerName, racers}) {
  return new URL(`squad/?${query({playerName: encodeURIComponent(playerName), racers: racers.join(',')})}`, page).href;
}

// People may retype a link: "Huge Baby" and "huge-baby" are the same racer.
function parseRacers(params) {
  const asked = (params.get('racers') ?? '').split(',').map(x => x.trim().toLowerCase().replace(/\s+/g, '-')).filter(Boolean);
  const racers = knownRacers(asked);
  return {racers, unknown: new Set(asked).size - racers.length};
}

export function parseDraftLink(search) {
  const params = new URLSearchParams(search);
  const draft = Number(params.get('draft'));
  const of = Number(params.get('of'));
  const valid = Number.isInteger(draft) && Number.isInteger(of) && draft >= 1 && draft <= of;
  return {...parseRacers(params), draft: valid ? draft : null, of: valid ? of : null};
}

const MAX_NAME = 60;

export function parseSquadLink(search) {
  const params = new URLSearchParams(search);
  return {...parseRacers(params), playerName: (params.get('playerName') ?? '').trim().slice(0, MAX_NAME)};
}

const ORDINALS = 10;

// "First", "Second and last"... Beyond the tenth only the last one gets a name.
export function draftPosition(draft, of) {
  if (of === 1) return t('shared.only');
  const ordinal = draft <= ORDINALS ? t(`shared.nth${draft}`) : '';
  if (draft < of) return ordinal;
  return ordinal ? t('shared.nthLast', {nth: ordinal}) : t('shared.last');
}
