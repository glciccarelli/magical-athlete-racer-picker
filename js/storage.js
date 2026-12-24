// ---------- localStorage persistence ----------
import {hasCustomRacers, isValidState, migrateOld, withDefaults} from './logic.js';

const KEY = 'magical-athlete-reparto-v3';
const OLD_KEYS = ['magical-athlete-reparto-v2', 'magical-athlete-reparto-v1'];

// Returns false if the browser refused to save.
export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return undefined; // something was there, but it is unreadable
  }
}

// Returns {state, notice}: state is null when starting from scratch.
export function loadState() {
  const saved = read(KEY);
  if (isValidState(saved)) return {state: withDefaults(saved), notice: null};
  if (hasCustomRacers(saved)) return {state: migrateOld(saved), notice: 'notice.migrated'};
  if (saved !== null) return {state: null, notice: 'notice.discarded'};
  const old = OLD_KEYS.map(read).find(s => s?.setup);
  try { OLD_KEYS.forEach(key => localStorage.removeItem(key)); } catch { /* no access to localStorage */ }
  if (old) return {state: migrateOld(old), notice: 'notice.migrated'};
  return {state: null, notice: null};
}

// Language, theme and squad are stored separately, so they survive a new game.
const LANG_KEY = 'magical-athlete-lang';

const THEME_KEY = 'magical-athlete-theme';

export function saveTheme(theme) {
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* no access to localStorage */ }
}

export function loadTheme() {
  try { return localStorage.getItem(THEME_KEY); } catch { return null; }
}

export function saveLang(lang) {
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* no access to localStorage */ }
}

export function loadLang() {
  try { return localStorage.getItem(LANG_KEY); } catch { return null; }
}

const SQUAD_KEY = 'magical-athlete-squad';

export const loadSquad = () => read(SQUAD_KEY);

export function saveSquad(ids) {
  try { localStorage.setItem(SQUAD_KEY, JSON.stringify(ids)); } catch { /* no access to localStorage */ }
}

// Points kept by the page of one player, one entry per shared hand.
const SCORE_KEY = 'magical-athlete-score:';

export const loadScore = hand => Number(read(SCORE_KEY + hand)) || 0;

export function saveScore(hand, score) {
  try { localStorage.setItem(SCORE_KEY + hand, score); } catch { /* no access to localStorage */ }
}
