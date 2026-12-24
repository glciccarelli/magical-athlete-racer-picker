// ---------- Language and theme controls, shared by every page ----------
import {LANGS, getLang, pickLang, setLang, t} from './i18n.js';
import {loadLang, loadTheme, saveLang, saveTheme} from './storage.js';
import {nextTheme, pickTheme} from './themes.js';

const $ = id => document.getElementById(id);
let theme;

function labelThemeButton() {
  const label = t('theme.change', {name: t(`theme.${theme}`)});
  $('theme').setAttribute('aria-label', label);
  $('theme').title = label;
}

function applyTheme(id) {
  theme = id;
  document.documentElement.dataset.theme = id;
  // Browsers on phones paint their own bar with this colour.
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue('--head').trim();
  labelThemeButton();
}

function applyLang(lang) {
  setLang(lang);
  document.documentElement.lang = lang;
  // These texts come from the project's own dictionaries, so they may contain <b> or <i>.
  for (const el of document.querySelectorAll('[data-i18n]')) el.innerHTML = t(el.dataset.i18n);
  $('lang').value = lang;
  labelThemeButton();
}

// `draw` paints everything that depends on the language. It runs now and on every change.
export function bindPage(draw) {
  $('lang').innerHTML = Object.entries(LANGS).map(([code, {label}]) => `<option value="${code}" lang="${code}">${label}</option>`).join('');
  applyTheme(pickTheme(loadTheme()));
  applyLang(pickLang(loadLang()));
  $('theme').addEventListener('click', () => {
    applyTheme(nextTheme(theme));
    saveTheme(theme);
  });
  $('lang').addEventListener('change', e => {
    applyLang(e.target.value);
    saveLang(getLang());
    draw();
  });
  draw();
}
