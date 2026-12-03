// What `lab tavern` reads of the keeper's turns every frame of his day (Kenneth's round 8: "he sometimes stands for a
// second or two doing nothing before he turns"): from the frame a heading he's asked to take is well off the way he
// faces, standing, to the first frame he turns towards it, how long he stood. Read off his facing as it's drawn
// frame to frame against the heading his brain asks (`doing().asked`).
import type { TavernKeeper } from '../../../src/world/tavernKeeper';

/** the longest he may stand before he turns to a heading he's asked to take (s) */
export const TURN_WAIT_MOST = 0.15;
/** how far off his facing a heading asked must be to count as a turn to make (rad: a small one is his hips' alone), and
 *  the least his facing must move in a frame to be turning (rad) */
const ASKED_OFF = 0.3, TURNING = 0.002;
/** how slow he must be going to stand (m/s), and the frames a second */
const STANDING = 0.1, RATE = 60;

/** The worst of something, and where. */
class Worst {
  value = -Infinity;
  at = '';
  see(value: number, at: () => string): void {
    if (value <= this.value) return;
    this.value = value;
    this.at = at();
  }
}

/** the angle from `a` to `b` (rad, -π to π) */
const turnFrom = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** His turns, read every frame: the longest he stood before one began. */
export class TurnWaitWatch {
  readonly waited = new Worst();
  /** turns read begun */
  turns = 0;
  private facingWas: number | null = null;
  private standing = 0;
  private standingAt = '';

  read(tv: TavernKeeper, doing: string): void {
    const d = tv.doing(), facing = d.facing;
    const moved = this.facingWas === null ? 0 : Math.abs(turnFrom(this.facingWas, facing));
    this.facingWas = facing;
    const off = Math.abs(turnFrom(facing, d.asked));
    const waiting = d.speed < STANDING && off > ASKED_OFF && moved < TURNING;
    if (waiting) {
      if (!this.standing) this.standingAt = `${doing}, asked ${(off * 180 / Math.PI).toFixed(0)}° round, ${d.foot}`;
      this.standing += 1 / RATE;
      return;
    }
    if (this.standing && moved >= TURNING) {
      this.turns++;
      const stood = this.standing, at = this.standingAt;
      this.waited.see(stood, () => `${stood.toFixed(2)} s (${at})`);
    }
    this.standing = 0;
  }

  problems(): string[] {
    if (!this.turns) return ['turn wait: he was never read turning from standing'];
    return this.waited.value > TURN_WAIT_MOST ? [`turn wait: he stood before turning ${this.waited.at}`] : [];
  }

  said(): string {
    return `turn wait: his turns from standing (${this.turns}): the longest he stood first `
      + `${this.waited.value === -Infinity ? '-' : this.waited.at}`;
  }
}
