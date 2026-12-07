// What `lab resize --drag --hand` read, judged (`handDrag.ts` plays the drag): the owner's own drag of the window
// by its edge, played at its pace with its pauses: every frame drawn at its own window's scales, none long. Pure,
// so it has a unit test (`test/handDragRead.test.mjs`).

/** The owner's drag (trace D3DV-CHAR, sent from #1236's preview as "seems slower than you claimed"): the window's
 *  width as each frame that changed it marked it, ms from the trace's start, at 722 css px tall on a 1536x864
 *  screen at 1.25. Its frames came 40 to 70 ms apart while it moved, and it paused for 160 to 490 ms every second
 *  or so (and once for 1.6 s), where a still hand jittered a pixel. */
export const OWNERS_DRAG: readonly (readonly [number, number])[] = [
  [14847, 1172], [14951, 1242], [15014, 1319], [15055, 1368], [15104, 1372], [15465, 1315], [15549, 1180],
  [15771, 1106], [15833, 1054], [16104, 1216], [16160, 1318], [16236, 1360], [16306, 1375], [16361, 1376],
  [16618, 1375], [16674, 1336], [16743, 1220], [16826, 1166], [16875, 1164], [18493, 1166], [18584, 1215],
  [18674, 1286], [18723, 1355], [18764, 1370], [18806, 1378], [18854, 1380], [18903, 1384], [18945, 1386],
  [19091, 1404], [19139, 1438], [19181, 1480], [19236, 1491], [19396, 1490], [19514, 1482], [19556, 1372],
  [19598, 1280], [19653, 1227], [19702, 1218], [19750, 1216], [19910, 1218], [20028, 1295], [20077, 1394],
  [20125, 1420], [20160, 1426], [20466, 1326], [20528, 1166], [20598, 1124], [20646, 1116], [20730, 1115],
  [20799, 1116], [20910, 1192], [21007, 1334], [21091, 1391], [21369, 1390], [21500, 1234], [21646, 1068],
  [21750, 1067], [22237, 1068], [22348, 1183], [22403, 1306], [22612, 1363], [22674, 1364],
];
/** the width the window had before the drag (css px), its height through it, and the screen's pixel ratio */
export const OWNERS_WINDOW = { before: 1130, height: 722, ratio: 1.25 };

/** a pause in the drag: two marks further apart than `ms` whose widths differ by `px` at most (a still hand's
 *  jitter), the width held till the next; between any other two the hand moved, a size a frame. A gap with the
 *  window moved far is one of the owner's long frames (15.6 s: 218 ms, the width 1180 to 1106), not a pause. */
export const PAUSE = { ms: 130, px: 4 };

/** The drag's width `at` ms from its start: through a pause (`PAUSE`) it stands on the last mark's, else it goes
 *  from one mark's to the next's. */
export function widthAt(at: number, marks = OWNERS_DRAG): number {
  const start = marks[0][0];
  const time = start + at;
  if (time <= start) return marks[0][1];
  for (let i = 0; i + 1 < marks.length; i++) {
    const [from, fromWidth] = marks[i];
    const [to, toWidth] = marks[i + 1];
    if (time >= to) continue;
    if (to - from > PAUSE.ms && Math.abs(toWidth - fromWidth) <= PAUSE.px) return fromWidth;
    return Math.round(fromWidth + (toWidth - fromWidth) * (time - from) / (to - from));
  }
  return marks[marks.length - 1][1];
}

/** How long the drag lasts (ms), from its first mark to its last. */
export function dragLength(marks = OWNERS_DRAG): number {
  return marks[marks.length - 1][0] - marks[0][0];
}

/** One frame of the drag played: when it began (ms from the drag's start, the browser's clock), whether the
 *  window changed size for it, whether it was drawn at the HUD's scale its window's size is fitted with (`fitted`),
 *  and its page's work and the GPU's wait after it (ms). */
export interface HandFrame {
  at: number;
  moved: boolean;
  fitted: boolean;
  work: number;
  gpu: number;
}

/** a frame's length (ms) said as long in a hand's drag: past it a frame is a stutter seen, three of a 60 Hz
 *  display's frames */
export const LONG_MS = 50;

/** What a hand's drag may do: every frame drawn at its window's own scales (`unfitted` none: from play, "having a
 *  live resize rather than a debounced, gives a AAA game feeling"), and `long` frames over `LONG_MS` at most. */
export const HAND_LIMITS = { unfitted: 0, long: 2 };

/** The frames drawn at a scale other than their window's size is fitted with. */
export function unfitted(frames: HandFrame[]): HandFrame[] {
  return frames.filter((frame) => !frame.fitted);
}

/** A frame's length (ms): how long after it the next came, or its GPU's wait where that's longer (the GPU behind
 *  the page). The page's work and the GPU's wait added, as it was judged at first, count the browser's own frame
 *  twice, the GPU's wait running on through it: a still frame of a run read 19 ms so where frames came every 14
 *  (#1236). The last frame, with none after it, is its work. */
export function frameLength(frames: HandFrame[], at: number): number {
  const frame = frames[at];
  const next = frames[at + 1];
  const gap = next ? next.at - frame.at : frame.work;
  return Math.max(gap, frame.gpu);
}

/** The frames longer than `LONG_MS` (`frameLength`). */
export function longFrames(frames: HandFrame[]): HandFrame[] {
  return frames.filter((_, at) => frameLength(frames, at) > LONG_MS);
}

/** How long after each frame of the hand's moves the next came (ms), as the owner's trace timed its frames: the
 *  page's work and the browser's own frame between. The work and the GPU's wait added count the browser's frame
 *  twice, as the GPU's wait runs on through it. */
export function movedGaps(frames: HandFrame[]): number[] {
  const gaps: number[] = [];
  for (let i = 0; i + 1 < frames.length; i++) {
    if (frames[i].moved) gaps.push(frames[i + 1].at - frames[i].at);
  }
  return gaps;
}

/** When `frames` came, said in seconds (the first few). */
function whenOf(frames: HandFrame[]): string {
  const shown = frames.slice(0, 6).map((frame) => `${(frame.at / 1000).toFixed(2)} s`);
  return shown.join(', ') + (frames.length > shown.length ? ', ...' : '');
}

/** What's wrong with a place's hand drag. */
export function handProblems(place: string, frames: HandFrame[]): string[] {
  const problems: string[] = [];
  const late = unfitted(frames);
  if (late.length > HAND_LIMITS.unfitted) {
    problems.push(`${place}: ${late.length} frames of the drag were drawn at a scale not their window's (at `
      + `${whenOf(late)}): its UI laid out for another size`);
  }
  const long = longFrames(frames);
  if (long.length > HAND_LIMITS.long) {
    problems.push(`${place}: ${long.length} frames of the drag were over ${LONG_MS} ms long, till the next came or `
      + `their GPU was done (at ${whenOf(long)}; ${HAND_LIMITS.long} at the most)`);
  }
  return problems;
}
