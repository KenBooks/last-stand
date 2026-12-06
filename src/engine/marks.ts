// The marks laid on the ground, told to the engine (Bulwark's marks.rs, `Engine::set_marks`): the game's pool
// (`fx/marks.ts`) written into one block of floats as it changes. The engine bins them by the ground's cells round
// the camera and lays them in its lit shader; told again only as the pool changes (a mark laid or lifted, a fade's
// step), so a pool lying still costs a frame nothing.
import type { Core } from './core';
import { MARKS, MARKS_MOST, MARK_FLOATS, MARK_TUNE } from '../fx/marks';

/** What the engine was last told: how many marks (a harness reads it). */
export const MARKS_TOLD = { count: 0 };

export class Marks {
  private readonly numbers = new Float32Array(MARKS_MOST * MARK_FLOATS);
  /** the pool's changes last told, and whether none were told (a scene apart, a harness's frame without them) */
  private told = -1;
  private apart = false;

  constructor(private readonly core: Core) {}

  /** The marks for this frame: none for a scene apart (a guide's portrait) or with `MARK_TUNE.shown` 0. */
  tell(apart: boolean): void {
    const none = apart || MARK_TUNE.shown <= 0;
    if (MARKS.changes === this.told && none === this.apart) return;
    this.told = MARKS.changes;
    this.apart = none;
    const laid = none ? [] : MARKS.laid;
    const count = Math.min(laid.length, MARKS_MOST);
    for (let index = 0; index < count; index++) this.numbers.set(laid[index].numbers, index * MARK_FLOATS);
    MARKS_TOLD.count = count;
    this.core.engine.set_marks(this.numbers.subarray(0, count * MARK_FLOATS), count);
  }
}
