// ---------- Textos de la interfaz ----------
import es from '../data/i18n/es.js';

const LANGS = {es};
const current = 'es';

export function t(key, params = {}) {
  const {ui} = LANGS[current];
  const text = (params.n === 1 && ui[`${key}_one`]) || ui[key] || key;
  return text.replace(/\{(\w+)\}/g, (all, name) => (name in params ? params[name] : all));
}
