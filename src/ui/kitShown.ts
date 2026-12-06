// Whether a screen the kit draws is open, kept as classes on the body (`kit-modal`: a modal; `kit-screen`: a modal
// the save slots or the hero selection screen) for the page's styles to read (`styles/_base.scss`: the ghosts let go of the pointer, the crest
// hidden). Read there as `body:has(.modal.kit-mirror:not(.hidden)) :is(...) *`, every change anywhere in the page
// had the browser restyle all of it, 3,000 elements: 6 to 14 ms of each click of the guide's pages, and of every
// change of a screen's words (`lab guidewalk`).

/** the page's modals and screens whose class says whether they're drawn by the kit and shown */
const SCREENS = '.modal, #saves, #heroes';
/** a screen that isn't a modal, drawn by the kit and shown: the save slots, the hero selection screen's parts */
const SCREEN_SHOWN = '#saves.kit-mirror:not(.hidden), #heroes:not(.hidden) > .kit-mirror';

const watched = new WeakSet<Element>();
const observer = new MutationObserver(markShown);

/** The body's classes set from what shows now. */
function markShown(): void {
  const body = document.body;
  const modal = !!document.querySelector('.modal.kit-mirror:not(.hidden)');
  const screen = modal || !!document.querySelector(SCREEN_SHOWN);
  if (body.classList.contains('kit-modal') !== modal) body.classList.toggle('kit-modal', modal);
  if (body.classList.contains('kit-screen') !== screen) body.classList.toggle('kit-screen', screen);
}

/** Every modal and screen of the page watched as it's drawn by the kit, shown and hidden from now on (their class
 *  changed by whatever opens them, as before), `page` among them: called as one is first drawn by the kit. */
export function watchShown(page: Element): void {
  for (const element of [page, ...document.querySelectorAll(SCREENS)]) {
    if (watched.has(element)) continue;
    watched.add(element);
    observer.observe(element, { attributes: true, attributeFilter: ['class'] });
  }
  markShown();
}
