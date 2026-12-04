// The frame as the browser shows it, read against the display's own frames and the GPU's own clock (pure: no
// imports, so Node runs it as it is). A frame is shown only as the display begins one of its own, so a frame's
// interval is a whole number of the display's frames, and a phone's display changes its own: the S25's ran at 60 a
// second through a profile, untouched (S293-17EC), where it plays at 120, so every load of the frame there was shown
// after one 16.7 ms frame and the intervals bound the work outside the GPU's clock only loosely (`outsideOf`). In
// play its GPU ran three and four frames behind and showed a frame every 14.3 to 14.8 ms where its clock read 9.5 to
// 11 (V35F-6NP9, S293-17EC): time the GPU's side takes that no stamp of ours sees. So the profile also draws the
// frame two and three times in each of the browser's frames (`shownLadder.ts`) and reads the GPU's own clock between
// two drawings sent one after the other (`stillBetween`): how long it stands still from the first's end to the
// second's start is the GPU's work for a drawing that no stamp sees, whatever the display does.

/** A way that draws the frame more than once in each of the browser's frames: how many times, and onto what. */
export interface DrawnAgain {
  draws: number;
  /** the canvas it draws onto, in words: its rungs are read together */
  of: string;
}

/** What the GPU's clock did between two drawings of one of the browser's frames. */
export interface Between {
  /** from the first's end to the second's start by the GPU's clock (ms, the median) */
  still: number;
  /** how far apart the page sent the two (ms, the median) */
  sent: number;
  /** the pairs read */
  pairs: number;
}

/** One way of drawing the frame, as the browser showed it. */
export interface ShownRung {
  name: string;
  /** the mean interval from one shown frame to the next (ms) */
  frame: number;
  /** the frames timed */
  frames: number;
  /** the GPU's time for one of its frames by its own clock (ms, the median), none where nothing was sent to it or
   *  its clock gave no time */
  gpu: number | null;
  /** the pipelines made for it (another way of drawing makes its own, once) */
  made?: number;
  /** how many of the display's frames each was shown after, with the share of the frames shown so, the most first */
  steps: [count: number, share: number][];
  /** drawn more than once in each of the browser's frames */
  again?: DrawnAgain;
  /** the GPU's clock between two drawings of one of the browser's frames; none where no pair's times came back */
  between?: Between | null;
  /** from the last drawing of one of the browser's frames to the first of the next, by the GPU's clock (ms, the
   *  median) */
  across?: number | null;
  /** why it wasn't timed, where it wasn't */
  lost?: string;
}

/** The frame shown at each of its loads, and the display's own frame. */
export interface ShownLadder {
  /** the display's frame (ms): the interval with nothing sent to the GPU */
  step: number;
  rungs: ShownRung[];
}

/** How many of the display's frames (`step` ms each) each of `intervals` took, as shares, the most frequent first. */
export function stepsOf(intervals: number[], step: number): [number, number][] {
  if (!(step > 0) || !intervals.length) return [];
  const counts = new Map<number, number>();
  for (const interval of intervals) {
    const count = Math.max(1, Math.round(interval / step));
    counts.set(count, (counts.get(count) ?? 0) + 1);
  }
  const shares = [...counts].map(([count, frames]): [number, number] => [count, frames / intervals.length]);
  return shares.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
}

/** The middle of `values` (0 for none). */
export function middleOf(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** One drawing of the frame as a way sent it: the browser's frame it was drawn in (counted from any number), when
 *  the page sent it (ms), and where its stamps have come back, when the GPU began it by its own clock and how long
 *  it took (ms). */
export interface Drawing {
  shown: number;
  sentAt: number;
  began?: number;
  ms?: number;
}

/** What the GPU's clock did between each two of `drawings`, given in the order they were sent, both timed: between
 *  two of one of the browser's frames, and from the last of one to the first of the next. */
export function stillBetween(drawings: Drawing[]): { between: Between | null; across: number | null } {
  const within: number[] = [];
  const sent: number[] = [];
  const over: number[] = [];
  for (let at = 0; at + 1 < drawings.length; at++) {
    const one = drawings[at];
    const next = drawings[at + 1];
    if (one.began === undefined || one.ms === undefined || next.began === undefined) continue;
    const still = next.began - one.began - one.ms;
    if (next.shown === one.shown) {
      within.push(still);
      sent.push(next.sentAt - one.sentAt);
    } else if (next.shown === one.shown + 1) {
      over.push(still);
    }
  }
  const between = within.length ? { still: middleOf(within), sent: middleOf(sent), pairs: within.length } : null;
  return { between, across: over.length ? middleOf(over) : null };
}

/** A rung's steps as words: `shown after 2 of the display's frames 28%, 3 72%`. */
function stepWords(steps: [number, number][]): string {
  if (!steps.length) return '';
  const each = steps.map(([count, share], at) => {
    const percent = `${Math.round(share * 100)}%`;
    return at === 0 ? `${count} of the display's frames ${percent}` : `${count} ${percent}`;
  });
  return ` (shown after ${each.join(', ')})`;
}

/** What a rung drawn more than once says of the GPU's clock between its drawings, as the end of its line. */
function againWords(rung: ShownRung): string {
  if (!rung.again) return '';
  if (!rung.between) return ', no two drawings of one frame both timed';
  const across = rung.across == null ? '' : `, ${rung.across.toFixed(1)} from a frame's last to the next's first`;
  return `; sent ${rung.between.sent.toFixed(1)} ms apart, the GPU's clock stood still ${rung.between.still.toFixed(1)} `
    + `ms between two of one frame${across}`;
}

/** A rung as a line: its interval, the display's frames it took, the GPU's time and what lies between the two. */
function rungLine(rung: ShownRung): string {
  if (rung.lost) return `  ${rung.name}: not timed (${rung.lost})`;
  const shown = `${rung.frame.toFixed(1)} ms${stepWords(rung.steps)}`;
  if (rung.gpu === null) return `  ${rung.name}: ${shown}`;
  const made = rung.made ? `, ${rung.made} pipelines made` : '';
  if (rung.again) {
    return `  ${rung.name}: ${shown}, each drawing ${rung.gpu.toFixed(1)} ms by the GPU's clock${againWords(rung)}${made}`;
  }
  const between = rung.frame - rung.gpu;
  return `  ${rung.name}: ${shown}, the GPU's draws ${rung.gpu.toFixed(1)} ms by its clock, ${between.toFixed(1)} `
    + `between them${made}`;
}

/** the share of a rung's frames shown after its least count of the display's frames for all its work to fit them */
const FITS = 0.9;

/**
 * What the ladder says of the work outside the GPU's clock, by its frames' intervals. At most: a way of drawing
 * shown after `n` of the display's frames in nearly all its frames had all its work done within them, so what's
 * outside its clock is under `n` steps less its GPU's time (the least over the rungs). At least: a way never shown
 * within the frames its GPU's time alone fills has more work than they hold, by over what they leave free (the most
 * over the rungs). The rungs drawn more than once a frame are read by the GPU's clock instead (`unseenOf`).
 */
export function outsideOf(ladder: ShownLadder): { atMost: number | null; atLeast: number | null } {
  let atMost: number | null = null;
  let atLeast: number | null = null;
  for (const rung of ladder.rungs) {
    if (rung.lost || rung.again || rung.gpu === null || !rung.steps.length || !(ladder.step > 0)) continue;
    const least = Math.min(...rung.steps.map(([count]) => count));
    const [mostly, share] = rung.steps[0];
    if (mostly === least && share >= FITS) {
      const room = least * ladder.step - rung.gpu;
      if (atMost === null || room < atMost) atMost = room;
    }
    const filled = Math.max(1, Math.ceil(rung.gpu / ladder.step));
    if (least > filled) {
      // (never shown within one frame fewer than it took: all its work is over what those hold)
      const past = (least - 1) * ladder.step - rung.gpu;
      if (atLeast === null || past > atLeast) atLeast = past;
    }
  }
  return { atMost, atLeast };
}

/** What the GPU does for a drawing that its clock doesn't see, onto one canvas. */
export interface Unseen {
  /** the canvas, as its rungs name it */
  of: string;
  /** the GPU's work for a drawing no stamp sees (ms): the least its clock stood still between two of one frame;
   *  none where the page sent them further apart than the GPU takes to draw one, its clock's stand its own wait */
  unseen: number | null;
  /** a drawing by the GPU's clock, in the rung read (ms) */
  clock: number;
  /** how far apart the page sent the two (ms), in the rung read */
  sent: number;
  /** what's left from a frame's last drawing to the next frame's first, over `unseen` (ms): the browser putting the
   *  canvas on the screen, or the GPU's wait; none where it wasn't read */
  shown: number | null;
}

/**
 * What the rungs drawn more than once a frame say, canvas by canvas. Two drawings sent one after the other reach a
 * GPU still at the first while it takes longer to draw one than the page to send the next: its clock then stands
 * still between them only for work of its own that no stamp sees. The least over a canvas's rungs is read (a wait
 * only adds), and from a frame's last drawing to the next frame's first the least again, less that.
 */
export function unseenOf(ladder: ShownLadder): Unseen[] {
  const canvases = new Map<string, Read[]>();
  for (const rung of ladder.rungs) {
    if (rung.lost || !rung.again || !rung.between || rung.gpu === null) continue;
    const read: Read = { between: rung.between, across: rung.across ?? null, clock: rung.gpu };
    canvases.set(rung.again.of, [...(canvases.get(rung.again.of) ?? []), read]);
  }
  return [...canvases].map(([of, reads]) => unseenOn(of, reads));
}

/** A rung drawn more than once, as `unseenOf` reads it. */
interface Read {
  between: Between;
  across: number | null;
  clock: number;
}

/** What `reads`, the rungs drawn more than once onto one canvas, say together. */
function unseenOn(of: string, reads: Read[]): Unseen {
  // (the GPU still at the first drawing as the second reaches it: it takes longer to draw one than the page to send)
  const busy = reads.filter((read) => read.between.sent < read.clock);
  if (!busy.length) return { of, unseen: null, clock: reads[0].clock, sent: reads[0].between.sent, shown: null };
  const least = busy.reduce((kept, read) => (read.between.still < kept.between.still ? read : kept));
  const unseen = Math.max(0, least.between.still);
  const over = busy.filter((read) => read.across !== null).map((read) => Math.max(0, read.across! - unseen));
  return { of, unseen, clock: least.clock, sent: least.between.sent, shown: over.length ? Math.min(...over) : null };
}

/** What a canvas's rungs drawn more than once say, as a line. */
function unseenLine(found: Unseen): string {
  if (found.unseen === null) {
    return `  what the GPU spends between two drawings isn't read (${found.of}): the page sends them `
      + `${found.sent.toFixed(1)} ms apart, longer than the GPU takes to draw one (${found.clock.toFixed(1)} ms), so `
      + 'its clock stands still for its own wait';
  }
  const shown = found.shown === null ? '' : `, and ${found.shown.toFixed(1)} ms more at most from a frame's last `
    + 'drawing to the next frame\'s first (the browser putting the canvas on the screen, or the GPU\'s wait)';
  return `  so a drawing takes the GPU ${found.unseen.toFixed(1)} ms that its clock doesn't see (${found.of}: `
    + `${found.clock.toFixed(1)} ms by its clock, its clock still that long before the next sent `
    + `${found.sent.toFixed(1)} ms after it)${shown}`;
}

/** The ladder as a report's lines. */
export function ladderLines(ladder: ShownLadder): string[] {
  const hz = ladder.step > 0 ? Math.round(1000 / ladder.step) : 0;
  const lines = [
    'the frame as the browser shows it, by how much of it is drawn: a frame is shown as the display begins one of '
      + `its own (${ladder.step.toFixed(1)} ms each here, ${hz} a second: a phone's display slows untouched), so its `
      + 'interval is a whole number of them, and its mean says how often each',
    ...ladder.rungs.map(rungLine),
  ];
  const { atMost, atLeast } = outsideOf(ladder);
  const most = atMost === null ? '' : `at most ${atMost.toFixed(1)} ms`;
  const least = atLeast === null ? '' : `at least ${atLeast.toFixed(1)} ms`;
  const both = [least, most].filter(Boolean).join(', ');
  if (both) {
    lines.push(`  so by its intervals the work outside the GPU's clock (the browser's own, a pass with no stamp) is `
      + `${both} here`);
  }
  lines.push(...unseenOf(ladder).map(unseenLine));
  return lines;
}
