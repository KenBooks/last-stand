// The game's steps in a co-op room kept to the real clock, whatever the frame rate. Solo, a frame is a step, at most
// `STEP_MOST` long: a slow device's game runs slower, its own. In a room its partners play on the real clock, and a
// device drawing a frame a second moved its hero a twentieth as fast, read its keys and sent its reports once a
// second, and its partners saw him jerk from report to report (from the owner: "one at 5 FPS, he's moving like
// jerking for the other player... 1 FPS should only refer to rendering performance, it does not mean they should be
// sending their keys at 1 FPS"). So in a room a slow frame steps the time since the last step in steps of at most
// `STEP_MOST`, and between frames late in coming (the GPU's frame not done) a tick steps the game alone, its keys read
// and its reports sent, nothing drawn (`tickDue`, main.ts). Each step is stamped with its own moment (`stepNow`), so
// the reports of a frame's steps say when each was.

/** the longest a step of the game is (s) */
export const STEP_MOST = 1 / 20;
/** the most a frame catches up (s): longer (a page held up a while), the rest is let go, as solo */
const CATCH_UP_MOST = 1.5;
/** how late a frame is before a tick steps the game without it (ms): a frame at 20 fps or slower */
const LATE_FRAME_MS = 50;
/** how often a tick steps the game while frames are late (ms): a step at 30 Hz */
const TICK_EVERY_MS = 1000 / 30;
/** how often the page's timer looks for a late frame (ms) */
export const TICK_LOOK_MS = 10;

/** where the game's steps have come to (the page's clock, ms) */
let steppedTo = NaN;
/** when the last frame was drawn (ms) */
let drawnAt = NaN;
/** the moment of the step being taken (ms), none between steps */
let stepping: number | null = null;
/** whether a tick stepped the game since the last frame */
let ticked = false;
/** the lab's: the page's timer steps nothing, the lab stepping the ticks itself (a dev build's alone) */
let held = false;

/** In a dev build, the page's own timer held (`on`): the lab steps the ticks on its own clock. */
export function holdTicks(on: boolean): void {
  if (import.meta.env.DEV) held = on;
}

/** Whether the page's own timer is held (`holdTicks`). */
export function ticksHeld(): boolean {
  return held;
}

/** The moment the game's step now stands for (the page's clock, ms): a frame's catch-up steps each have their own. */
export function stepNow(): number {
  return stepping ?? performance.now();
}

/** Steps the game from where its steps came to up to `now`, in steps of at most `STEP_MOST`, each stamped with its
 *  moment (`last` true on the final step before a draw); time past `CATCH_UP_MOST` is let go. Returns whether at
 *  least one step ran. */
export function stepTo(now: number, step: (dt: number, last: boolean) => void): boolean {
  const from = Number.isNaN(steppedTo) ? now : Math.max(steppedTo, now - CATCH_UP_MOST * 1000);
  let at = from;
  let ran = false;
  while (now - at > 0.5) {
    const dt = Math.min(STEP_MOST, (now - at) / 1000);
    at = Math.min(now, at + dt * 1000);
    const last = now - at <= 0.5;
    stepping = at;
    ran = true;
    try {
      step(dt, last);
    } finally {
      stepping = null;
    }
  }
  steppedTo = now;
  return ran;
}

/** Whether a frame drawn at `now` steps the real time since the last step (`stepTo`) rather than its own paced step:
 *  in a room, once a tick has stepped since the last frame, or the frame is later than a step may be long. */
export function frameCatchesUp(now: number, inRoom: boolean): boolean {
  if (!inRoom || Number.isNaN(steppedTo)) return false;
  return ticked || now - steppedTo > STEP_MOST * 1000;
}

/** The game stepped up to `now` by a frame (its step taken, or none: paused, loading) or by the hidden page's tick:
 *  the next steps count from here. */
export function caughtUp(now: number): void {
  drawnAt = now;
  steppedTo = now;
  ticked = false;
}

/** Whether a tick at `now` steps the game: in a room, with the last frame late and a tick's time gone since the last
 *  step. */
export function tickDue(now: number, inRoom: boolean): boolean {
  if (!inRoom || Number.isNaN(drawnAt)) return false;
  return now - drawnAt > LATE_FRAME_MS && now - steppedTo >= TICK_EVERY_MS;
}

/** A tick at `now` steps the game alone, nothing drawn. */
export function tickTo(now: number, step: (dt: number) => void): void {
  ticked = true;
  stepTo(now, step);
}
