// A staged camera's eased flight (renderer.ts's `Shot.ease`): from where it stands to a new shot in a set time, and
// asked for another shot mid-way it sets off from where it is at the speed it has, so a flight turned aside never
// jerks. Each number follows a quintic Hermite curve: its speed and its acceleration are none at either end, so the
// camera gathers speed and settles as a crane or a dolly does in a film, never with a kick (from the owner, of the
// curio spots' 0.5 s cubic: "make transitions ... more cinematic and less jarring", "motion should be smoooth like a
// movie"; the cubic's acceleration jumped from none to its most in its first frame). A flight may bow out of its
// straight line (`arc`: an offset at its middle, laid on by a bump of the same smoothness), so the camera pulls back
// into the room and comes in again rather than sliding along a wall, and a number may move in a window of the
// flight's time alone (`window`: a crane rises first and then travels, or travels and then comes down, so a flight
// up to the loft doesn't go through its deck).
// From Victor's review of #1321: "cancelling out of curio placement view is abrupt and not pleasant. Same with moving
// between curios" (the stage's glide was a `damp`, at its fastest in its first frame).

/** The arc's bump at `s` (0 to 1): none at either end with no slope or curve there, 1 at the middle. */
const bump = (s: number): number => 64 * s * s * s * (1 - s) * (1 - s) * (1 - s);
/** The bump's slope at `s`. */
const bumpSlope = (s: number): number => 192 * s * s * (1 - s) * (1 - s) * (1 - 2 * s);

/** Where a number moves in its flight's time: from `from` to `to` (shares of it, 0 to 1). */
export interface Window {
  from: number;
  to: number;
}

const WHOLE: Window = { from: 0, to: 1 };

/** A flight of `n` numbers: where it set off, how fast they moved then, where it goes, how far it bows out at its
 *  middle, the window each moves in, how far along it is (s). */
export class Flight {
  private readonly from: Float64Array;
  private readonly speed: Float64Array;
  private readonly to: Float64Array;
  private readonly arc: Float64Array;
  private readonly windows: Window[];
  private t = 0;
  private time = 0;

  constructor(readonly n: number) {
    this.from = new Float64Array(n);
    this.speed = new Float64Array(n);
    this.to = new Float64Array(n);
    this.arc = new Float64Array(n);
    this.windows = Array.from({ length: n }, () => WHOLE);
  }

  /** Whether `to` is where it is going already (a shot asked for again each frame starts no new flight). */
  bound(to: ArrayLike<number>): boolean {
    for (let i = 0; i < this.n; i++) if (Math.abs(this.to[i]! - to[i]!) > 1e-5) return false;
    return true;
  }

  /** Where its number `i` is going. */
  goal(i: number): number {
    return this.to[i]!;
  }

  /** Stood still at `at` (staged afresh, or cut to a shot). */
  rest(at: ArrayLike<number>): void {
    for (let i = 0; i < this.n; i++) {
      this.from[i] = this.to[i] = at[i]!;
      this.speed[i] = this.arc[i] = 0;
      this.windows[i] = WHOLE;
    }
    this.t = this.time = 0;
  }

  /** Where its numbers are now (into `out`). */
  now(out: Float64Array): Float64Array {
    this.read(out, null);
    return out;
  }

  /** Off to `to` over `time` s from where it is now, at the speed it has now, bowing out by `arc` at its middle, each
   *  number moving in its window of the time (`windows`, the whole of it where none is given). */
  aim(to: ArrayLike<number>, time: number, arc: ArrayLike<number> | null = null,
    windows: readonly (Window | undefined)[] = []): void {
    const here = new Float64Array(this.n);
    const speed = new Float64Array(this.n);
    this.read(here, speed);
    for (let i = 0; i < this.n; i++) {
      this.from[i] = here[i]!;
      this.speed[i] = speed[i]!;
      this.to[i] = to[i]!;
      this.arc[i] = arc ? arc[i]! : 0;
      this.windows[i] = windows[i] ?? WHOLE;
    }
    this.t = 0;
    this.time = time;
  }

  /** Its numbers at share `s` of its time (0 to 1) written into `out`, where it is left as it was (a way tried). */
  sample(s: number, out: Float64Array): Float64Array {
    const t = this.t;
    this.t = s * this.time;
    this.read(out, null);
    this.t = t;
    return out;
  }

  /** The flight just aimed aimed again from where it set off, another way (`arc`, `windows`): a way tried. */
  reaim(to: ArrayLike<number>, arc: ArrayLike<number> | null, windows: readonly (Window | undefined)[] = []): void {
    for (let i = 0; i < this.n; i++) {
      this.to[i] = to[i]!;
      this.arc[i] = arc ? arc[i]! : 0;
      this.windows[i] = windows[i] ?? WHOLE;
    }
  }

  /** Moved on `dt` s and its numbers written into `out`. */
  step(dt: number, out: Float64Array): void {
    this.t = Math.min(this.time, this.t + dt);
    this.read(out, null);
  }

  /** Where its numbers are now and how fast each moves (per s): the quintic from `from` to `to` in its window, the
   *  speed it set off at carried and let go over the whole flight, the arc's bump laid on. A quintic stopped and
   *  started at a window's ends has no speed or acceleration there, so a window leaves no kick. */
  private read(out: Float64Array, speed: Float64Array | null): void {
    const time = this.time;
    const s = time > 0 ? this.t / time : 1;
    const [s2, s3, s4, s5] = [s * s, s * s * s, s ** 4, s ** 5];
    // (the speed carried from before, let go over the whole flight)
    const carried = s - 6 * s3 + 8 * s4 - 3 * s5;
    const carriedSlope = 1 - 18 * s2 + 32 * s3 - 15 * s4;
    const [lift, liftSlope] = [bump(s), bumpSlope(s)];
    for (let i = 0; i < this.n; i++) {
      const [p0, v0, p1, bow] = [this.from[i]!, this.speed[i]! * time, this.to[i]!, this.arc[i]!];
      const window = this.windows[i]!;
      const span = window.to - window.from;
      const w = Math.min(1, Math.max(0, (s - window.from) / span));
      const share = smoother(w);
      const shareSlope = w > 0 && w < 1 ? smootherSlope(w) / span : 0;
      out[i] = p0 + (p1 - p0) * share + v0 * carried + bow * lift;
      if (!speed) continue;
      speed[i] = time > 0 ? ((p1 - p0) * shareSlope + v0 * carriedSlope + bow * liftSlope) / time : 0;
    }
  }
}

/** The quintic ease (smootherstep): 0 to 1 with no speed or acceleration at either end. */
export const smoother = (t: number): number => t * t * t * (t * (6 * t - 15) + 10);
/** The quintic ease's slope. */
const smootherSlope = (t: number): number => 30 * t * t * (1 - t) * (1 - t);

/** The arc's bump, for a glide of the renderer's own (back from a staged shot): see `bump`. */
export const arcBump = bump;
