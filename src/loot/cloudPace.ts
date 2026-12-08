// How often this device writes the cloud save (cloud.ts), held under what the saves service allows (server/saves:
// `WRITES_PER_MINUTE` 10, `WRITES_PER_10_MIN` 50, `WRITES_PER_HOUR` 300 a part written, per account and site). The
// sync ran 3 s after every save, so a player setting out curios one after another wrote some 20 times a minute; the
// service refused every write past its 10th with a 429 ("too many writes"), said on the save slots screen's bar alone,
// and nothing went up again till the next save or the minute's check: a page closed meanwhile left its last changes on
// this device (from play, Kenneth's: "opened on PC at home, then closed. After on same account opened on laptop, none
// was saved"). Pure, so `npm run loot:test` holds it (`cloudPace.test.ts`).

/** One of the service's limits: so many writes in any window this long. */
export interface WriteLimit { most: number; windowMs: number }

/** The service's limits (server/saves/saves.mjs `writes`), each kept one write short of it: the clocks of this device
 *  and the service differ a little, and a write in flight as the window turns counts on both sides of it. */
export const WRITE_LIMITS: readonly WriteLimit[] = [
  { most: 10 - 1, windowMs: 60_000 },
  { most: 50 - 1, windowMs: 10 * 60_000 },
  { most: 300 - 1, windowMs: 60 * 60_000 },
];

/** The limits the sync keeps (`WRITE_LIMITS`): the lab's `cloud` lifts them, its scenarios hours of play in a
 *  minute against a saves service of its own that allows as much (tools/lab/node/savesService.mjs). */
export const PACE: { limits: readonly WriteLimit[] } = { limits: WRITE_LIMITS };

/** The longest window: a write older than this counts against nothing. */
const LONGEST = Math.max(...WRITE_LIMITS.map((limit) => limit.windowMs));

/** The writes of `times` (ms, any order) still counted at `now`. */
export const recentWrites = (times: readonly number[], now: number): number[] =>
  times.filter((time) => now - time < LONGEST).sort((a, b) => a - b);

/**
 * The earliest time (ms, `now` or later) at which `count` more writes keep every limit, given the writes made at
 * `times`: for each window, as many of its oldest writes must have left it as there would be too many in it.
 */
export function nextWriteAt(times: readonly number[], now: number, count = 1, limits = PACE.limits): number {
  const recent = recentWrites(times, now);
  let at = now;
  for (const { most, windowMs } of limits) {
    if (count > most) continue;
    const inWindow = recent.filter((time) => now - time < windowMs);
    const over = inWindow.length + count - most;
    // (the `over`th oldest write in the window leaving it frees room for all `count`)
    if (over > 0) at = Math.max(at, inWindow[over - 1] + windowMs);
  }
  return at;
}
