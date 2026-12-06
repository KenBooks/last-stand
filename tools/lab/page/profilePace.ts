// The pure half of `lab profile`'s check of the whole profile's time (`profileBudget.ts`): the lab's clock and frames
// paced as a phone's, and the whole time a profile said it would take as it went, by its own plan and by the pane's
// count as it was. No imports: its unit test runs it in Node (`tools/lab/test/profilePace.test.mjs`).

/** A clock and the browser's frames as a phone has them. */
export interface Paced {
  /** the time (ms): each frame at least a phone's long, the time between frames as it really passes */
  clock: () => number;
  /** the browser's next frame */
  nextFrame: () => Promise<void>;
}

/** The lab's real clock and frames paced as a phone's: each frame takes `frameMs` or what it really took, the
 *  longer, and the page's work between frames counts as it ran. */
export function phonePaced(realNow: () => number, realFrame: () => Promise<void>, frameMs: number): Paced {
  let paced = realNow();
  let syncedAt = paced;
  const clock = (): number => paced + (realNow() - syncedAt);
  const nextFrame = async (): Promise<void> => {
    const before = realNow();
    paced += before - syncedAt;
    syncedAt = before;
    await realFrame();
    const after = realNow();
    paced += Math.max(frameMs, after - before);
    syncedAt = after;
  };
  return { clock, nextFrame };
}

/** How far a profile was and what it said was left, at one of its frames (ms, by its clock). */
export interface Said {
  at: number;
  done: number;
  total: number;
  left: number;
}

/** The whole a profile said it would take, by its own plan and by the pane's count as it was (s). */
export interface SaidWhole {
  planned: number;
  counted: number;
}

/** The whole time a profile said it would take, `share` of the way through its `seconds`, by its own plan and by
 *  the pane's count as it was (the time a frame so far, times every frame planned at the start: each part at all its
 *  rounds). The S25's said "about 240 s left" of a profile that took 61 (42XE-0770). */
export function saidWhole(said: Said[], seconds: number, share: number): SaidWhole | undefined {
  const first = said[0];
  if (!first || said.length < 2) return undefined;
  const one = said.find((each) => each.at - first.at >= share * seconds * 1000) ?? said[said.length - 1];
  const spent = one.at - first.at;
  const counted = spent + (spent / one.done) * (first.total - one.done);
  return { planned: (spent + one.left) / 1000, counted: counted / 1000 };
}

/** How far `whole` is off `seconds`, as a share of it. */
export const offBy = (whole: number, seconds: number): number => Math.abs(whole - seconds) / seconds;
