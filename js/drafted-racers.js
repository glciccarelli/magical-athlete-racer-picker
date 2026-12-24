// ---------- Page: the racers of one draft round ----------
// Everything comes from the link. It is a visual aid: it does not follow the picks.
import {BY_ID, racerItem} from './cards.js';
import {t} from './i18n.js';
import {draftPosition, parseDraftLink} from './links.js';
import {interactionsFor} from './logic.js';
import {bindPage} from './page.js';

const {racers, unknown, draft, of} = parseDraftLink(location.search);
const main = document.getElementById('content');

bindPage(() => {
  const title = draft ? t('shared.draft', {draft, of}) : t('shared.draftPlain');
  document.title = `${title} · Magical Athlete`;
  if (!racers.length) {
    main.innerHTML = `<h2>${t('shared.emptyTitle')}</h2><div class="panel"><p class="lead sm">${t('shared.empty')}</p></div>`;
    return;
  }
  const inPlay = racers.map(id => ({id}));
  main.innerHTML =
    `<h2>${title}</h2>` +
    `<p class="lead">${draft ? `<b>${draftPosition(draft, of)}</b> · ` : ''}${t('browse.count', {n: racers.length})}</p>` +
    (unknown > 0 ? `<p class="sum bad">${t('shared.unknown', {n: unknown})}</p>` : '') +
    `<ul class="bibs">${racers.map(id => racerItem(BY_ID.get(id), interactionsFor(id, inPlay))).join('')}</ul>`;
});
