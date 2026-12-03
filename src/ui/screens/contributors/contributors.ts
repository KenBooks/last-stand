// The contributors' window (`#contributors`): the village's contributors' board inspected (its place
// data/places/contributors.ts, by E, a click or a tap on it; from the owner: "people can read more details and nav to
// their socials via (E) Inspect"). A card a contributor (data/contributors.ts): their badge drawn from their initials
// in their colour (no pictures: everything is drawn), their login and name, what they work on and since when, what
// they built, and their links, each opened in a new tab. Close, Esc, E again or walking off put it away; it's a
// dialog (ui/dialogs.ts), so mouse look lets go while it's up. The list scrolls within the box where a screen is short.
import { screen } from '../../screenKit';
import { dialog } from '../../dialogs';
import { villageUse } from '../../../game/villageUses';
import { showVillageCard } from '../../villageCard';
import { openPanels } from '../../menus';
import { sfx } from '../../../core/audio';
import { idOpen } from '../../domCache';
import { CONTRIBUTORS, initialsOf, type Contributor } from '../../../data/contributors';

declare module '../../../data/village' {
  interface VillageUses { contributors: true }
}

const box = (): HTMLElement | null => document.getElementById('contributors');

/** Whether the window is up (a harness reads it). */
export const contributorsOpen = (): boolean => idOpen('contributors');

/** `who`'s badge: a shield in their colour, their initials on it (an inline SVG, drawn). */
export function badgeSVG(who: Contributor): string {
  const fill = `hsl(${who.hue} 45% 34%)`, rim = `hsl(${who.hue} 55% 62%)`;
  return '<svg class="cb-badge" viewBox="0 0 64 72" aria-hidden="true">'
    + `<path d="M6 6 H58 V30 Q58 56 32 68 Q6 56 6 30 Z" fill="${fill}" stroke="${rim}" stroke-width="3"/>`
    + `<path d="M12 12 H52 V30 Q52 51 32 61 Q12 51 12 30 Z" fill="none" stroke="rgba(255,240,200,.25)" stroke-width="1.5"/>`
    + `<text x="32" y="36" text-anchor="middle" dominant-baseline="middle">${initialsOf(who)}</text></svg>`;
}

/** An element of `tag` with `cls`, its text `text`. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
}

/** `who`'s card: badge, names, role, blurb, what they built, links. */
function card(who: Contributor): HTMLElement {
  const c = el('article', 'cb-card');
  c.style.setProperty('--hue', String(who.hue));
  const head = el('header', 'cb-head');
  head.insertAdjacentHTML('afterbegin', badgeSVG(who));
  const names = el('div', 'cb-names');
  names.append(el('div', 'cb-login', who.login));
  if (who.name) names.append(el('div', 'cb-name', who.name));
  names.append(el('div', 'cb-role', `${who.role} · since ${who.since}`));
  head.append(names);
  const built = el('ul', 'cb-built');
  for (const line of who.built) built.append(el('li', '', line));
  const links = el('div', 'cb-links');
  for (const link of who.links) {
    const a = el('a', 'btn cb-link', link.label);
    a.href = link.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.setAttribute('aria-label', `${who.login} on ${link.label} (opens in a new tab)`);
    links.append(a);
  }
  c.append(head, el('p', 'cb-blurb', who.blurb), built, links);
  return c;
}

/** The window shown, or put away. */
export function showContributors(on: boolean): void {
  const b = box();
  if (!b || b.classList.contains('hidden') === !on) return;
  b.classList.toggle('hidden', !on);
  if (on) b.querySelector<HTMLElement>('.cb-list')!.scrollTop = 0;
  sfx.click();
}

screen({
  init() {
    const b = box();
    if (!b) return;
    b.querySelector('.cb-list')!.replaceChildren(...CONTRIBUTORS.map(card));
    b.querySelector<HTMLButtonElement>('.cb-close')!.addEventListener('click', (e) => {
      e.stopPropagation();
      showContributors(false);
    });
  },
});
dialog({ open: contributorsOpen, close: () => showContributors(false) });
// (the board used in the village: game/villageUses.ts)
villageUse('contributors', {
  use() { showVillageCard(null); openPanels(null); showContributors(true); },
  leave() { showContributors(false); },
  shows: contributorsOpen,
});
