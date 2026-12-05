// The skill tray's frame, sculpted in the family of the orbs' (`barSculpt.ts`): the same twin-bead moulding run
// round the tray with rounded corners, each bar's two rails run into its side, a slot's own small frame, a pair of
// leaves lying along its top and a jewel at its foot. Forms alone, in px of the art; `sculpt/light.ts` lights them.
import { METAL, ORB_FORM, dome, leaf, lozengeJewel } from './barSculpt.ts';
import { relief, stamp, twinBead, type Relief } from './sculpt/relief.ts';
import { sweep, Trace } from './sculpt/sweep.ts';

/** The tray's frame (px of the art): how far its moulding's middle lies inside the tray's box, its corners' radius
 *  (the moulding itself is the orbs': `ORB_FORM.moulding`). */
export const TRAY_FORM = { inset: 4.4, corner: 9 } as const;

const HALF_PI = Math.PI / 2;

/** An end of the tray as a relief `w` by `h` px of the art at `k` samples a px: the tray's box begins at `x0` and
 *  the bar's row at `y0`, the tray `tall`; the frame's moulding comes in along the top from the piece's right edge,
 *  turns down the tray's left side and goes out along its foot, and the bar's two rails come in from the left edge
 *  into that side, dark iron between each and the bar's glass. (The other end is this one mirrored.) */
export function sculptTrayEnd(w: number, h: number, k: number, x0: number, y0: number, tall: number): Relief {
  const into = relief(w, h, k);
  const { moulding, rail, bar } = ORB_FORM;
  const { inset, corner } = TRAY_FORM;
  const left = x0 + inset;
  const top = y0 + inset;
  const foot = y0 + tall - inset;
  const middle = y0 + tall / 2;
  // (iron from each rail to the bar's glass, up to the tray's side)
  stamp(into, { x0: 0, y0, x1: left, y1: y0 + tall }, METAL.iron, (_x, y, hit) => {
    const side = Math.abs(y - middle);
    hit.d = Math.max(bar - 1.5 - side, side - rail);
    hit.z = 0.6;
  });
  const swept = { material: METAL.gold, half: moulding.half, profile: twinBead(0.42), base: 1.2, thick: moulding.thick };
  // (the rails, each the way the orb's piece sweeps it: the upper toward the orb, the lower away from it)
  // (each ends under the side's outer bead: run to its middle, its round end stood up through it as a knob)
  const meets = left - moulding.half * 0.6;
  sweep(into, new Trace().to(meets, middle - rail).to(-4, middle - rail).done(), swept);
  sweep(into, new Trace().to(-4, middle + rail).to(meets, middle + rail).done(), swept);
  const frame = new Trace();
  frame.to(w + 4, top);
  frame.to(left + corner, top);
  frame.arc(left + corner, top + corner, corner, -HALF_PI, -Math.PI);
  frame.to(left, foot - corner);
  frame.arc(left + corner, foot - corner, corner, Math.PI, HALF_PI);
  frame.to(w + 4, foot);
  sweep(into, frame.done(), swept);
  return into;
}

/** A slot's frame as a relief `size` px of the art square: a small moulding round it, its corners rounded. */
export function sculptSlotFrame(size: number, k: number): Relief {
  const into = relief(size, size, k);
  const half = 3.6;
  const corner = 3;
  const near = half + 0.4;
  const far = size - near;
  const frame = new Trace();
  frame.to(far - corner, near);
  frame.to(near + corner, near);
  frame.arc(near + corner, near + corner, corner, -HALF_PI, -Math.PI);
  frame.to(near, far - corner);
  frame.arc(near + corner, far - corner, corner, Math.PI, HALF_PI);
  frame.to(far - corner, far);
  frame.arc(far - corner, far - corner, corner, HALF_PI, 0);
  frame.to(far, near + corner);
  frame.arc(far - corner, near + corner, corner, 0, -HALF_PI);
  sweep(into, frame.done(), { material: METAL.gold, half, profile: twinBead(0.5), base: 0.8, thick: 3 });
  return into;
}

/** The tray's crest as a relief `w` by `h` px of the art: two leaves lying out along the top moulding from a stud
 *  at (`x`, `y`), as the orbs' fans' are creased. They stand over the moulding, which another picture draws. */
export function sculptTrayCrest(w: number, h: number, k: number, x: number, y: number): Relief {
  const into = relief(w, h, k);
  const over = ORB_FORM.moulding.thick + 0.6;
  leaf(into, METAL.gold, x - 3, y + 0.5, x - 31, y - 2.5, 0.12, -0.16, 9.5, over, 0.2);
  leaf(into, METAL.gold, x + 3, y + 0.5, x + 31, y - 2.5, -0.12, 0.16, 9.5, over, -0.2);
  dome(into, METAL.jewel, x, y, 3.4, over + 0.6, 2.6);
  return into;
}

/** The tray's jewel as a relief `w` by `h` px of the art: the orbs' own, smaller, at (`x`, `y`) on the moulding
 *  along the tray's foot. */
export function sculptTrayJewel(w: number, h: number, k: number, x: number, y: number): Relief {
  const into = relief(w, h, k);
  lozengeJewel(into, x, y, 0.7);
  return into;
}
