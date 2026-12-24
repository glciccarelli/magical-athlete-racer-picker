// ---------- Sharing a link ----------
import {t} from './i18n.js';

// Phones open their share menu. Elsewhere the link is copied, and if the browser does not
// allow it, it is shown to be copied by hand.
export async function shareLink(button, title, url) {
  if (navigator.share && matchMedia('(pointer:coarse)').matches) {
    try {
      await navigator.share({title, url});
      return;
    } catch (error) {
      if (error.name === 'AbortError') return; // closed the menu without sharing
    }
  }
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    prompt(t('share.manual'), url);
    return;
  }
  const label = button.innerHTML;
  if (button.dataset.copied) return;
  button.dataset.copied = 'yes';
  button.textContent = t('share.copied');
  setTimeout(() => {
    button.innerHTML = label;
    delete button.dataset.copied;
  }, 2500);
}
