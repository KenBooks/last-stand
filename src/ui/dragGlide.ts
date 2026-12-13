// An item moved across panels while a drag is held (`dragLift.ts`): a stored helm into the helm slot a worn one was
// lifted out of, a worn piece down into a stored one's cell, an item from one store to the other. Each grid scrolls,
// so the engine cuts off what's drawn past its edge, and an item shifted there slid out of sight (from play: "when
// draggin from worn to inventory, no animation, no nothing"). Its cell is drawn empty and a picture of it glides
// over every panel instead, on the drag's layer (`itemPicture` in `kit/forward.ts`), there and back as the pointer
// moves on, and is taken away the moment it's dropped.
import { itemPicture } from './kit/forward';
import { onFrame } from './kit/panel';
import { easeInOut, now, reducedMotion } from './kit/motion';
import type { Panel } from './kit/panel';
import { uiScales } from './scale';

type Box = { x: number; y: number; w: number; h: number };

/** how long a glide takes, there or back (s) */
const GLIDE_S = 0.2;

/** one item's glide: its picture, where it goes from and to (css px), how far along (0 its cell, 1 the lifted one)
 *  and which way */
interface Glide {
  moving: HTMLElement;
  panel: Panel;
  side: number;
  from: Box;
  to: Box;
  along: number;
  toward: 0 | 1;
  at: number;
}

const glides: Glide[] = [];
let stopTicks: (() => void) | null = null;

/** Whether moving `moving` into `lifted`'s place crosses panels, where a shift is cut off (a stored item and a slot,
 *  or the two stores). */
export const crossesPanels = (moving: Element, lifted: Element): boolean =>
  moving.closest('.store') !== lifted.closest('.store');

/** `moving`'s picture sent gliding from `from` to `to`, its cell drawn empty; one already gliding back turns round. */
export function glideIn(moving: HTMLElement, from: Box, to: Box): void {
  const going = glides.find((glide) => glide.moving === moving);
  if (going) {
    going.toward = 1;
    return;
  }
  const picture = itemPicture(moving);
  if (!picture) return;
  moving.classList.add('lifted');
  glides.push({ moving, ...picture, from, to, along: 0, toward: 1, at: now() });
  place(glides[glides.length - 1]);
  stopTicks ??= onFrame(tick);
}

/** `moving`'s glide sent back to its cell, its picture taken away as it arrives. */
export function glideBack(moving: HTMLElement): void {
  const going = glides.find((glide) => glide.moving === moving);
  if (going) going.toward = 0;
}

/** Every glide ended at once (a drop: the items stand in their new cells as the grids are drawn again). */
export function glidesEnd(): void {
  while (glides.length) end(glides[0]);
}

/** Where each glide's picture is drawn now (css px), for `lab draglift`. */
export function glidesShown(): Box[] {
  return glides.map((glide) => glide.panel.rect()).filter((box): box is Box => !!box);
}

/** Each glide stepped toward its end, one back in its cell ended. */
function tick(): void {
  const t = now();
  for (const glide of [...glides]) {
    const dt = Math.min(Math.max(0, t - glide.at), 0.05);
    glide.at = t;
    const reach = reducedMotion() ? 1 : dt / GLIDE_S;
    glide.along = glide.toward
      ? Math.min(1, glide.along + reach)
      : Math.max(0, glide.along - reach);
    if (!glide.toward && glide.along === 0) end(glide);
    else place(glide);
  }
}

/** A glide's picture laid where it stands along its way. */
function place(glide: Glide): void {
  const share = easeInOut(glide.along);
  const k = uiScales.touch;
  // (centre to centre: a slot is larger than a cell)
  const middle = (box: Box): [number, number] => [box.x + box.w / 2, box.y + box.h / 2];
  const [fromX, fromY] = middle(glide.from);
  const [toX, toY] = middle(glide.to);
  const x = (fromX + (toX - fromX) * share) / k - glide.side / 2;
  const y = (fromY + (toY - fromY) * share) / k - glide.side / 2;
  glide.panel.style({ inset: [y, 'auto', 'auto', x] });
}

/** A glide's picture taken away and its item's cell drawn again. */
function end(glide: Glide): void {
  glide.panel.remove();
  glide.moving.classList.remove('lifted');
  glides.splice(glides.indexOf(glide), 1);
  if (glides.length || !stopTicks) return;
  stopTicks();
  stopTicks = null;
}
