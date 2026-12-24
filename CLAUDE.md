# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

An unofficial, fan-made companion page for the board game Magical Athlete: set up the table, draft racers, and track races and points. It is a static site on GitHub Pages, with no backend, no build step, no framework and no dependencies: plain HTML, CSS and ES modules, served as they are in the repo.

## Commands

```sh
python3 -m http.server                        # serve at http://localhost:8000 (ES modules do not load from file://)
npm test                                      # all tests (node --test)
node --test test/links.test.js                # one file
node --test --test-name-pattern="undo works" test/logic.test.js   # one test
node tools/import-racers.mjs [folder]         # regenerate racer data and images
```

There is no linter. The tests cover logic, data, links and translations, not the DOM: check interface changes in a browser.

The importer needs `cwebp` and a clone of `johnnlds/Magical-Athlete-Racers` (by default in `Magical-Athlete-Racers/`, which is gitignored and must never be committed or modified). It overwrites `data/racers.js`, `data/interactions.js` and `assets/racers/`, so do not edit those by hand.

## Architecture

**Three pages, shared modules.** `index.html` is the app (`js/main.js` → `js/ui.js`). `drafted-racers/` and `squad/` are read-only pages opened from shared links. They set `<base href="../">` so every relative path resolves as in the main page. All paths must stay relative, because the site lives under `/magical-athlete-racer-picker/`, and must match file names in exact case.

**State and rendering.** `js/logic.js` holds the game as one plain JSON object plus functions that mutate it, with no DOM access. `js/ui.js` handles a click, calls a logic function, then `render()` rebuilds the current phase (`setup` → `draft` → `game`) with `innerHTML` and saves. Consequences:
- Anything that must survive a redraw is restored explicitly in `render()`: focus, open interaction lists, and the "New game" element, which is moved into each phase's button group.
- Typing in a field must not trigger a full `render()`: it would swallow the click that blurred the field (see `onScoreChange` and `updateSetup`).
- Interpolated user text goes through `esc()`.

**Racer references.** Decks, tables and hands store indexes into `state.racers`, not racer ids. `state.players` is in seating order. Each draft round waits for a starter (`draft.starter === null`), then snakes from that seat and back.

**Saved games.** `js/storage.js` is the only module that touches localStorage. Saved games must never break the page:
- A new setup option gets its default in `defaultState()`; `withDefaults()` fills it into older saves.
- An incompatible change means bumping `STATE_VERSION` and the key, and adding the old key to `OLD_KEYS`. Only the players are carried over, with a notice.
- Update `isValidState()` with any change of shape.

Language, theme, "My squad" and the points of the squad page have their own keys and are independent of the game.

**Shared links** (`js/links.js`) carry all their data in the query string, with racers by id, so they work in any language. Renaming a racer id breaks links and saved games. Nothing syncs between devices: points added on `squad/` stay on that device.

**Dialogs.** The racer browser and "My squad" are `<dialog>`s that never read or change the game state.

## Texts and languages

- English is the source: racer and interaction texts in `data/racers.js` and `data/interactions.js`, interface texts in `data/i18n/en.js`. Missing translations fall back to English. The default language is Spanish, whatever the browser says.
- `data/i18n/es.js` uses rioplatense Spanish. Base game names and powers follow the Argentine edition as provided by the user, except Twin, which is still missing. Rules, interactions and Second Wind are our own translation, and the footer says so.
- Extra Mile racers are left in English on purpose, in every language.
- The static text of the three HTML files is the Spanish text of its `data-i18n` key; a test enforces it, so change both.
- `test/i18n.test.js` lists the pages, the modules and the key prefixes it scans. Add new ones there.

## Extending

- **Expansion:** add it to `data/sets.js`, its racers to `data/racers.js` through the importer, and its `set.<id>` texts. Setup and the racer browser pick it up.
- **Theme:** a block of CSS variables in `css/themes.css`, its id in `js/themes.js` and its `theme.<id>` name. A test checks contrast. Use the variables rather than fixed colours, so new elements work in all themes. The default theme is `:root` in `css/styles.css`.
- **Language:** a `data/i18n/<code>.js` shaped like `es.js`, registered in `js/i18n.js`.

## Conventions

- Talk to the user in Spanish. Code comments, tests and developer-facing messages are in English; commit messages so far are in Spanish.
- Each feature gets a `feature/<name>` branch from `develop`, merged back with `--no-ff`. The user merges `develop` into `main`, which is what gets published. Do not commit to `main` or push unless asked.
- Keep the "unofficial helper" notice and the credits in the footer. The game's texts and art belong to CMYK and the Extra Mile authors, and the source repo has no licence: ask before copying anything else from it.
- Layouts must work from 320px up. A card keeps the same size face down and face up.
