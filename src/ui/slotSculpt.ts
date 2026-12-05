// A skill slot's frame, sculpted in the family of the orbs' (`barSculpt.ts`): a small twin-bead moulding round the
// slot, its corners rounded. Forms alone, in px of the art; `sculpt/light.ts` lights them. (The slots stood in a
// tray framed by the orbs' own moulding, a pair of leaves along its top and a jewel at its foot: a border round the
// slots' borders, taken out by the owner as too tall, "remove double border... and just have one, skills".)
import { METAL } from './barSculpt.ts';
import { relief, twinBead, type Relief } from './sculpt/relief.ts';
import { Trace, sweep } from './sculpt/sweep.ts';

const HALF_PI = Math.PI / 2;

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
