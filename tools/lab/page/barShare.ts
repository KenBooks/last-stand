// The bottom bar's share of the frame that shows it (`lab barshow`), timed: the same event played with the bar
// following its page and with the bar's tick taken out (frozen as it stood, so the frame makes, lays out, paints and
// sends nothing of it), in turns, and the middle frame of each. The bag's opening is a long frame of its own (its
// panel's sheet followed, laid out and painted), so the frame's whole time says little of the bar; the difference
// between the two is all the bar adds to it, its tick, its layout and its draws alike. From the owner: "our goal is
// not more than 1ms to show this". By the browser's clock, so a reading for a quiet machine, never a line to hold.
//
// The page's styles are brought up to date inside the time, both ways (`stylesSettled`). Opening the bag rewrites the
// page's menu, and the first to ask the page whether an element shows pays for its styles, 4 ms here: the bar's tick
// asks in that frame (the HUD's class changed over it), and with the bar frozen nobody did, so the browser paid the
// same after the frame, outside the time, and the bar read 3.7 to 4.9 ms dearer in the yard for work that isn't its.
import { openPanels } from '../../../src/ui/menus';
import { barFrozenIn } from './barWork';
import type { Lab } from './lab';

/** the turns each way, and the frames stepped between two for the bar and the bag's panel to settle */
const TURNS = 9;
const BETWEEN = 8;

/** The page's styles brought up to date, as the browser does after a frame whoever asked in it. */
function stylesSettled(): void {
  document.body.checkVisibility();
}

/** The bag opened or shut, and the frame after timed with the page's styles after it (ms by the browser's clock). */
async function timedBag(lab: Lab, open: boolean): Promise<number> {
  openPanels(open ? 'inventory' : null);
  const began = window.__labClock.realNow();
  await lab.step(1);
  stylesSettled();
  return window.__labClock.realNow() - began;
}

/** The middle one of `times`. */
function middle(times: number[]): number {
  const sorted = [...times].sort((one, other) => one - other);
  return sorted[sorted.length >> 1];
}

/** The bag opened or shut with the bar following it (a function of its own, for `--profile=followedBag`). */
async function followedBag(lab: Lab, open: boolean): Promise<number> {
  return timedBag(lab, open);
}

/** The bag opened or shut with the bar frozen (`--profile=frozenBag`). */
async function frozenBag(lab: Lab, open: boolean): Promise<number> {
  let took = 0;
  await barFrozenIn(async () => {
    took = await timedBag(lab, open);
  });
  return took;
}

/** A frame's times with the bar following and frozen. */
interface Share { following: number[]; frozen: number[] }

/** The bag opened and shut `TURNS` times each way, with the bar following and frozen in turns. */
async function turns(lab: Lab): Promise<{ opened: Share; shut: Share }> {
  const opened: Share = { following: [], frozen: [] };
  const shut: Share = { following: [], frozen: [] };
  for (let turn = 0; turn < TURNS; turn++) {
    opened.following.push(await followedBag(lab, true));
    await lab.step(BETWEEN);
    shut.following.push(await followedBag(lab, false));
    await lab.step(BETWEEN);
    opened.frozen.push(await frozenBag(lab, true));
    await lab.step(BETWEEN);
    shut.frozen.push(await frozenBag(lab, false));
    await lab.step(BETWEEN);
  }
  return { opened, shut };
}

/** A share in words: "9.8 with the bar, 9.5 with it frozen (0.3 the bar's)". */
function shareSaid(share: Share): string {
  const following = middle(share.following);
  const frozen = middle(share.frozen);
  const own = (following - frozen).toFixed(1);
  return `${following.toFixed(1)} with the bar, ${frozen.toFixed(1)} with it frozen (${own} the bar's)`;
}

/** The bar's share of the frame the bag opens in and of the one it shuts in, `where` the hero stands, in words. */
export async function barShareSaid(lab: Lab, where: string): Promise<string> {
  const { opened, shut } = await turns(lab);
  return `the bag opened ${where} ${shareSaid(opened)}, shut ${shareSaid(shut)}`;
}
