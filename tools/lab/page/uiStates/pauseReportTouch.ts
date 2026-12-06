// `lab ui`'s `pauseReportTouch` state (`../uiKit.ts` `Steps`): the pause menu's Performance tab in touch mode as a
// phone leaves it once a profile is sent: nothing recorded (Start recording and Send last minute under their note),
// the profile's result line and its costliest three parts, Send the report gone. The menu is opened on the phone's
// window before full screen and the window grown to the screen's, as the game goes full screen at a first tap
// (`ui/autoFullScreen.ts`; the S25's 751x298, then 832x384). Every part of the tab must lie clear of every other
// (`../uiPartsApart.ts`): on the owner's phone the recording note lay over Send last minute and the Profiler's name
// on its lower edge. The engine had laid the buttons' row out one line tall, as wide as its two buttons to a
// fraction of a px, and wrapped the second under the first as it broke its lines (Bulwark's layout steps). Its
// canary pulls the note up over the buttons, which must be found.
import { APART, closePause, openPause, PAUSE_CANARY, pauseShown } from '../uiPause';
import { touchMode } from '../uiTouch';
import { asked, caught } from '../uiKit';
import { plantInPause } from '../../../../src/ui/pauseSheet';
import type { Lab } from '../lab';
import type { Found, Planted, Steps } from '../uiKit';

/** the profile's result as a phone's was sent (`ui/profileTab.ts`: its note, its three costliest parts) */
const SENT_NOTE = 'Report sent, thank you. Its code: 42XE-0770';
const SENT_PARTS = [
  'opaque, the page\'s shaders: looks joined: the world\'s: 5.2 ms (31%)',
  'opaque, still meshes: 4.5 ms (27%)',
  'blended and added: looks joined: effects: 2.8 ms (16%)',
];
/** the profile's words before it ran, put back as the state closes */
const IDLE_NOTE = 'What each part of the frame costs here, on this device (about 20 s)';
/** the phone's window before full screen, as shares of the screen's (the S25's 751x298 of 832x384) */
const BEFORE_FULL = { width: 751 / 832, height: 298 / 384 };
/** frames for the menu to be laid out at each size */
const LAID_FRAMES = 3;
/** the problem the overlap canary must raise */
export const APART_CANARY: Planted = { name: APART, what: 'the recording note pulled up over its buttons' };
/** how far the canary pulls the recording note up (px of the menu): over the buttons' row, whatever its height */
const CANARY_PULL = 30;

/** the canary's rule taken out again */
let unplant: (() => void) | null = null;

/** The profile's result as sent, shown under Profile this spot (`ui/profileTab.ts` `send`). */
function showSent(): void {
  document.querySelector('.profile-note')!.textContent = SENT_NOTE;
  const list = document.querySelector<HTMLElement>('.profile-parts')!;
  const item = (text: string) => Object.assign(document.createElement('li'), { textContent: text });
  list.replaceChildren(...SENT_PARTS.map(item));
  list.classList.remove('hidden');
  document.querySelector('#btn-profile-send')!.classList.add('hidden');
}

/** The tab opened in touch mode on the window before full screen, the result shown, then the window grown to the
 *  screen; with the canary, the note pulled up over its buttons. */
async function open(lab: Lab): Promise<void> {
  await touchMode(lab);
  const screen = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  const width = Math.round(screen.width * BEFORE_FULL.width);
  const height = Math.round(screen.height * BEFORE_FULL.height);
  await lab.showOn({ width, height, ratio: screen.ratio });
  openPause('performance', asked.canary);
  showSent();
  await lab.step(LAID_FRAMES);
  await lab.showOn(screen);
  await lab.step(LAID_FRAMES);
  if (asked.canary) unplant = plantInPause([{ at: '#recording-note', box: { margin: [-CANARY_PULL, 0, 0, 0] } }]);
}

/** The canary taken out, the result put away and the menu closed. */
function close(): void {
  unplant?.();
  unplant = null;
  document.querySelector('.profile-note')!.textContent = IDLE_NOTE;
  document.querySelector('.profile-parts')!.classList.add('hidden');
  closePause();
}

/** The tab within the window, every part of it clear of every other (`pauseShown`). */
async function checked(_canary: boolean, lab: Lab): Promise<Found> {
  const found = await pauseShown(lab, 'performance');
  const over = found.problems.filter((problem) => problem.endsWith(`(${APART})`)).length;
  const parts = over ? `${over} pairs of parts over each other` : 'every part clear';
  found.lines.push(`performance tab, a profile sent, touch, grown to full screen: ${parts}`);
  return found;
}

const STATE: Steps = {
  order: 423,
  inRun: true,
  open,
  close,
  check: checked,
  canary: caught(PAUSE_CANARY, APART_CANARY),
};
export default STATE;
