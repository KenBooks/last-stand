// A screen's markup written afresh while it shows (a tab's page, a list filtered), held so it never flickers (#973;
// from play: "in guide and in play together when switching tabs there is noticeable flicker and/or layout shift").
// The kit draws a new element's words only once they're painted and wraps them only once its box is laid out, both a
// frame or more after it's made: drawn at once, the first frame was empty boxes with their words squeezed narrow,
// 3 to 12% of Play together's and the guide's pixels apart from the frame after (`lab ui --states coopSwitch,
// guideSwitch`). So the elements replaced stay drawn where they stood, and the new ones are drawn at nothing (their
// words painted all the same, `keepsTexts`) until nothing is left to paint or lay out; then one frame swaps them.
import type { Panel } from './panel';
import type { Node } from './sheetNode';
import { laidLength, relaidLength, type PanelLook } from '../../engine/ui';

/** the most frames a rewrite is held: a page held longer shows as it comes, never late */
export const HOLD_MOST = 8;
/** the frames a rewrite is held once its words are painted: a text is laid out at its size as it's said (13597113e),
 *  so the frame its last words were painted in is enough. Two, a frame more, and with the paints a frame held to 90,
 *  a foe's guide page showed 5 frames after its click (`lab ui --states guideSwitch`) */
export const LAID_AFTER = 1;

/** What a tree holds while a rewrite gets ready: the panels replaced, still drawn, and the nodes made in their place,
 *  each with the look its rules give it (none till it's followed), given back the frame the old ones go; how many
 *  frames it's been held, and for how many of the last its words were all painted. */
export interface Hold {
  old: Panel[];
  fresh: Map<Node, PanelLook | null>;
  frames: number;
  painted: number;
}

/** A new hold, nothing in it yet. */
export const emptyHold = (): Hold => ({ old: [], fresh: new Map(), frames: 0, painted: 0 });

/** Whether `node`'s children can be held where they stand: it's drawn as last laid out, and isn't scrolled. A tree
 *  that a rewrite before changed this frame has no boxes to read (the guide's tabs, then its entries, then its page:
 *  read laid out afresh, its pieces stood piled out of place), and isn't held. */
export function canHold(node: Node): boolean {
  return node.kids.length > 0 && node.panel.rect() !== null && !node.panel.scrolled;
}

/** The left and top of `panel`'s border, in its own units, as each side is set (a number or the four sides). */
function borderOf(panel: Panel): { top: number; left: number } {
  const border = panel.styled.border;
  if (typeof border === 'number') return { top: border, left: border };
  if (Array.isArray(border)) {
    const sides = border as number[];
    return { top: sides[0] ?? 0, left: sides[3] ?? sides[1] ?? sides[0] ?? 0 };
  }
  return { top: 0, left: 0 };
}

/** The left and top of `panel`'s border as the engine laid it out, px of its own (each held to its steps). */
function laidBorderOf(panel: Panel, scale: number): { top: number; left: number } {
  const border = borderOf(panel);
  return { top: laidLength(border.top * scale), left: laidLength(border.left * scale) };
}

/** `node`'s children's panels stood still where they're drawn now, out of its layout (each its last box, absolute
 *  in its padding box): returned to be taken away as the hold lets go. One not drawn is taken away now. Each is
 *  given back on the engine's own step: given its border as styled (0.6 laid out as 38/64) and its box over the
 *  scale, a panel stood a step up and left of where it was drawn, and a guide page held through a switch drew its
 *  words a shade otherwise for a frame (0.9% of the frame, `lab ui --states guideSwitch`). */
export function standStill(node: Node, kids: Node[], scale: number): Panel[] {
  const round = node.panel.rect()!;
  const border = laidBorderOf(node.panel, scale);
  const kept: Panel[] = [];
  for (const kid of kids) {
    const box = kid.panel.rect();
    kid.anchor?.remove();
    if (!box) {
      kid.panel.remove();
      continue;
    }
    kid.panel.style({
      position: 'absolute',
      inset: [relaidLength(box.y - round.y - border.top, scale), 'auto', 'auto',
        relaidLength(box.x - round.x - border.left, scale)],
      width: relaidLength(box.w, scale),
      height: relaidLength(box.h, scale),
      margin: 0,
    });
    kept.push(kid.panel);
  }
  return kept;
}

/** The hold let go: each new node shown as its rules have it and the panels replaced taken away, in the same frame
 *  (shown at the next follow instead, the frame between drew neither). */
export function release(hold: Hold): void {
  // (a node a later rewrite took away is left: its panel's id is another's now)
  for (const [node, look] of hold.fresh) {
    if (!node.panel.gone) node.panel.look({ opacity: look?.opacity, keepsTexts: look?.keepsTexts });
  }
  for (const panel of hold.old) panel.remove();
}

/** The look a held new node is drawn with: at nothing, its words painted all the same. */
export function heldLook(look: PanelLook): PanelLook {
  return { ...look, opacity: 0, keepsTexts: true };
}
