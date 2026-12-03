// What the keeper's checks in `lab tavern` share: the worst of a reading and where it was, what a fixture gives, and
// the spots round the tables a mug is left at or a hero stands by, and frames stepped till something comes.
import type { Frame, Lab } from './lab';
import { edgeNear, TABLE_TOPS, type TableTop } from '../../../src/world/tavernTables';

/** The worst of something, and where. */
export class Worst {
  value = -Infinity;
  at = '';
  see(value: number, at: () => string): void {
    if (value <= this.value) return;
    this.value = value;
    this.at = at();
  }
}

/** What a fixture gives `lab tavern`. */
export interface Found { lines: string[]; problems: string[] }

/** A spot a hand's width in from a top's edge, on its side `side` (a point beyond the edge it's nearest). */
export function sideSpot(
  t: TableTop, toward: { x: number; z: number },
): { x: number; z: number; e: ReturnType<typeof edgeNear> } {
  const e = edgeNear(t, toward.x, toward.z);
  return { x: e.x - e.nx * 0.1, z: e.z - e.nz * 0.1, e };
}

/** the points round each table a mug is left at, or a hero stands by: a long top's two long sides at its middle and
 *  an end, a round one's two ways round */
export function aroundTables(): { top: TableTop; toward: { x: number; z: number } }[] {
  const out: { top: TableTop; toward: { x: number; z: number } }[] = [];
  for (const t of TABLE_TOPS) {
    if (t.hx !== undefined) {
      out.push({ top: t, toward: { x: t.x + 2, z: t.z } }, { top: t, toward: { x: t.x - 2, z: t.z + 0.3 } });
      out.push({ top: t, toward: { x: t.x, z: t.z + 3 } });
    } else out.push({ top: t, toward: { x: t.x + 2, z: t.z + 1 } }, { top: t, toward: { x: t.x - 1, z: t.z - 2 } });
  }
  return out;
}

/** how long a moment is waited for (frames) */
const WAIT = 3000;

/** frames stepped till `done` (true) or `most` of them (false), with `input` each */
export async function framesUntil(lab: Lab, done: () => boolean, most = WAIT, input?: () => Frame): Promise<boolean> {
  for (let f = 0; f < most; f++) {
    if (done()) return true;
    await lab.step(1, input);
  }
  return done();
}
