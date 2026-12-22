// ---------- Colour themes ----------
// In rotation order; the first one is the default. The colours are in css/themes.css.
export const THEMES = ['table', 'baba-yaga', 'egg', 'genius', 'gloth'];

export const pickTheme = saved => (THEMES.includes(saved) ? saved : THEMES[0]);

export const nextTheme = theme => THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
