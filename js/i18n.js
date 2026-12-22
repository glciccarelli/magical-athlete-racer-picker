// ---------- Idiomas ----------
// Para sumar uno: crear data/i18n/<código>.js con la forma de es.js y agregarlo a LANGS.
// Lo que falte en un idioma se muestra en inglés.
import en from '../data/i18n/en.js';
import es from '../data/i18n/es.js';

export const LANGS = {en, es};
const FALLBACK = 'en';
let current = FALLBACK;

export const getLang = () => current;

export function setLang(lang) {
  current = Object.hasOwn(LANGS, lang) ? lang : FALLBACK;
}

// Primero lo que eligió la persona, después el idioma del navegador, después inglés.
export function pickLang(saved, preferred = []) {
  const codes = [saved, ...preferred].filter(Boolean).map(code => code.toLowerCase().split('-')[0]);
  return codes.find(code => Object.hasOwn(LANGS, code)) ?? FALLBACK;
}

export function t(key, params = {}) {
  const find = ui => (params.n === 1 ? ui[`${key}_one`] : undefined) ?? ui[key];
  const text = find(LANGS[current].ui) ?? find(LANGS[FALLBACK].ui) ?? key;
  return text.replace(/\{(\w+)\}/g, (all, name) => (name in params ? params[name] : all));
}

// Textos de un corredor y el idioma en que quedaron.
export function racerText(racer) {
  const translated = LANGS[current].racers?.[racer.id];
  return translated ? {...translated, lang: current} : {name: racer.name, power: racer.power, rule: racer.rule, lang: FALLBACK};
}

export function interactionText(interaction) {
  return LANGS[current].interactions?.[interaction.id] ?? interaction.text;
}
