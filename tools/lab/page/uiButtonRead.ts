// A button as the player sees it, for `lab ui`'s states: where the engine draws it in its page element's place
// (`.kit-mirror`, #973), its drawn box and how far its words reach past it. Read off the page, a drawn button's
// label was read on the page's out-of-sight copy, which the player never sees (`uiPerfAsk.ts`, `uiInvite.ts`).
import { boxOf as drawnBox, kitDrawsItself } from './lab';
import { drawnFor } from '../../../src/ui/kit/press';
import type { Panel } from '../../../src/ui/kit/panel';
import { linesOf } from './uiDecision';

/** how far past its button a label's box may reach (css px): its text shadows' reach and rounding */
export const SPILL_SLACK = 2;

/** What a button reads as: its lines, its box (css px) and how far its words are drawn past it (css px). */
export interface ButtonRead {
  lines: number;
  box: DOMRect;
  spill: number;
}

/** A button as the player sees it: where the engine draws it, its box drawn, how far its words reach past it, and
 *  one line (the kit keeps a button's words whole: `whole` on `.btn`); else the page's own box and lines. */
export function buttonRead(button: HTMLElement): ButtonRead {
  const panel = kitDrawsItself(button) ? drawnFor(button) : null;
  if (!panel) return { lines: linesOf(button), box: button.getBoundingClientRect(), spill: 0 };
  const box = drawnBox(button);
  return { lines: 1, box, spill: wordsSpill(panel, box) };
}

/** How far past `box` (css px) the furthest of `panel`'s texts (it and those inside it) is drawn: a line of runs
 *  kept whole (a button's words) is centred in its box however long, and a label too long for its button was drawn
 *  out past both its sides, 1629 px of words in a 525 px button, read as one line and as wide as its words. */
export function wordsSpill(panel: Panel, box: DOMRect): number {
  const drawn = panel.said ? panel.rect() : null;
  let most = 0;
  if (drawn && drawn.w > 0) {
    const past = [box.left - drawn.x, drawn.x + drawn.w - box.right, box.top - drawn.y, drawn.y + drawn.h - box.bottom];
    most = Math.max(0, ...past);
  }
  for (const inside of panel.inside) most = Math.max(most, wordsSpill(inside, box));
  return most;
}
