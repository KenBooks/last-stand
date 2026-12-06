// `lab ui`'s `loading` state (`../uiKit.ts` `Steps`): the loading screen, put back over the lobby as the page served
// it (the boot removes it once the lobby shows), its bar part way and a tip shown, and its GitHub link checked.
import { caught } from '../uiKit';
import type { Lab } from '../lab';
import type { Found, Steps } from '../uiKit';
import { GITHUB_CANARY, githubFits } from '../uiGithub';

/** how far along its bar is pictured */
const LOADING_SHARE = '0.4';
/** a tip of the longest kind, so the link is checked clear of two lines of it */
const TIP = '<b>TIP</b>Bank after a hard wave: everything you carry is lost if you fall before you leave the arena.';

/** the loading screen put back, or null where this tree's page has none */
let shown: HTMLElement | null = null;

/** The loading screen as the page was served with it: its markup read again from the page's own address. */
async function servedLoading(): Promise<HTMLElement | null> {
  const page = await fetch(location.href).then((response) => response.text());
  const served = new DOMParser().parseFromString(page, 'text/html').getElementById('loading');
  return served ? document.importNode(served, true) : null;
}

async function openLoading(): Promise<void> {
  shown = await servedLoading();
  if (!shown) return;
  shown.querySelector<HTMLElement>('.ld-bar')?.style.setProperty('--p', LOADING_SHARE);
  const tip = shown.querySelector<HTMLElement>('.ld-tip');
  if (tip) {
    tip.innerHTML = TIP;
    tip.classList.add('on');
  }
  document.body.appendChild(shown);
  // (as the boot has it while the screen is up: the turn notice's styles read it, src/ui/loading.ts)
  document.body.classList.remove('loaded');
  document.documentElement.classList.add('fonts-ready');
}

function closeLoading(): void {
  shown?.remove();
  document.body.classList.add('loaded');
  shown = null;
}

async function loadingShown(canary: boolean, lab: Lab): Promise<Found> {
  if (!shown) return { lines: ['  no loading screen in this tree'], problems: [] };
  return githubFits('loading', canary, lab);
}

const STATE: Steps = {
  order: 15,
  open: openLoading,
  close: closeLoading,
  check: loadingShown,
  canary: caught(GITHUB_CANARY),
};
export default STATE;
