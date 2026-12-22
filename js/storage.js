// ---------- localStorage persistence ----------
import {isValidState, migrateOld} from './logic.js';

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
  if (isValidState(saved)) return {state: saved, notice: null};
  if (saved !== null) return {state: null, notice: 'notice.discarded'};
  const old = OLD_KEYS.map(read).find(s => s?.setup);
  try { OLD_KEYS.forEach(key => localStorage.removeItem(key)); } catch { /* no access to localStorage */ }
  if (old) return {state: migrateOld(old), notice: 'notice.migrated'};
  return {state: null, notice: null};
}

// The language is stored separately, so it survives a new game.
const LANG_KEY = 'magical-athlete-lang';

export function saveLang(lang) {
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* no access to localStorage */ }
}

export function loadLang() {
  try { return localStorage.getItem(LANG_KEY); } catch { return null; }
}
