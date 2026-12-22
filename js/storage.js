// ---------- Guardado en localStorage ----------
import {isValidState, migrateV1} from './logic.js';

const KEY = 'magical-athlete-reparto-v2';
const OLD_KEY = 'magical-athlete-reparto-v1';

// Devuelve false si el navegador no dejó guardar.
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
    return undefined; // había algo, pero no se puede leer
  }
}

// Devuelve {state, notice}: state es null si hay que empezar de cero.
export function loadState() {
  const saved = read(KEY);
  if (isValidState(saved)) return {state: saved, notice: null};
  if (saved !== null) return {state: null, notice: 'notice.discarded'};
  const old = read(OLD_KEY);
  try { localStorage.removeItem(OLD_KEY); } catch { /* sin acceso a localStorage */ }
  if (old?.setup) return {state: migrateV1(old), notice: 'notice.migrated'};
  return {state: null, notice: null};
}

// El idioma se guarda aparte: sobrevive a una partida nueva.
const LANG_KEY = 'magical-athlete-lang';

export function saveLang(lang) {
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* sin acceso a localStorage */ }
}

export function loadLang() {
  try { return localStorage.getItem(LANG_KEY); } catch { return null; }
}
