// ---------- Languages ----------
// To add one: create data/i18n/<code>.js shaped like es.js and add it to LANGS.
// Anything missing in a language falls back to English.
import en from '../data/i18n/en.js';
import es from '../data/i18n/es.js';

export const LANGS = {en, es};
const FALLBACK = 'en';
let current = FALLBACK;

export const getLang = () => current;

export function setLang(lang) {
  current = Object.hasOwn(LANGS, lang) ? lang : FALLBACK;
}

// The user's own choice first, then the browser language, then English.
export function pickLang(saved, preferred = []) {
  const codes = [saved, ...preferred].filter(Boolean).map(code => code.toLowerCase().split('-')[0]);
  return codes.find(code => Object.hasOwn(LANGS, code)) ?? FALLBACK;
}

export function t(key, params = {}) {
  const find = ui => (params.n === 1 ? ui[`${key}_one`] : undefined) ?? ui[key];
  const text = find(LANGS[current].ui) ?? find(LANGS[FALLBACK].ui) ?? key;
  return text.replace(/\{(\w+)\}/g, (all, name) => (name in params ? params[name] : all));
}

// A racer's texts and the language they ended up in.
export function racerText(racer) {
  const translated = LANGS[current].racers?.[racer.id];
  return translated ? {...translated, lang: current} : {name: racer.name, power: racer.power, rule: racer.rule, lang: FALLBACK};
}

export function interactionText(interaction) {
  return LANGS[current].interactions?.[interaction.id] ?? interaction.text;
}
