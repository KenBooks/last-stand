// What `lab resize --drag` read, judged (`resizeDrag.ts` takes the readings): a drag's frames against the still
// frames before them, and the screen once the drag's last size has stood. Pure, so it has a unit test
// (`test/resizeDragRead.test.mjs`).

/** One frame's readings: its parts by the browser's clock (ms) and what the kit did in it. */
export interface DragFrame {
  /** the browser's turn with the window put on the frame's size: the resize heard, the page's styles and layout,
   *  the browser's own frame, and the lab's call that asks for it (in a still frame too, at the size it has) */
  turn: number;
  /** how many resizes the frame heard */
  heard: number;
  /** the game's frame, stepped and drawn, and how long after it the GPU was done with it (the next frames drawn
   *  meanwhile, as in play) */
  frame: number;
  gpu: number;
  /** the changes the kit's panels sent the engine, and the times the label atlas was emptied */
  sent: number;
  emptied: number;
  /** the HUD's scale as the frame was drawn */
  scale: number;
  /** the window's size (css px, `1519x855`), and whether a set of the bar's pieces was being made, for the frames'
   *  lines (`--frames`) */
  size?: string;
  making?: boolean;
  /** what the frame sent the GPU's queue (KB: buffers and textures written, pictures copied), and the textures it
   *  made and let go with their texels (millions), for the frames' lines */
  uploadedKb?: number;
  texturesMade?: number;
  texelsMade?: number;
  texturesFreed?: number;
  texelsFreed?: number;
  /** whether it was drawn at the HUD's scale its window's size is fitted with (`scalesFor` in ui/scale.ts) */
  fitted?: boolean;
}

/** One place's drag as read. */
export interface DragRead {
  place: string;
  still: DragFrame[];
  drag: DragFrame[];
  /** the screen once the last size has stood: texts unpainted, the bar's pieces still being made, the HUD's scale */
  after: { unpainted: number; making: boolean; scale: number; unfitted?: string | null };
  /** the HUD's scale before the drag, at the size the drag ends on */
  scaleBefore: number;
  /** the sets of the bottom bar's pieces made from the drag's start to its end */
  setsMade: number;
  /** the bar's pieces handed to their maker while the size moved, their scale not stood (none counted on a commit
   *  without it) */
  movingMade?: number;
  /** the scales told the page's stylesheet while the size moved (none counted on a commit without it) */
  movingStyled?: number;
  /** a hand's drag, paused as a hand pauses (`--hand`): its fittings as the size stood are the game's to make,
   *  judged by where they came (`handDragRead.ts`), not counted */
  paced?: boolean;
}

/** What a drag's frame may cost: `over` times the still frames' median and `slack` ms (the page's work, and the
 *  GPU's wait apart), every frame drawn at its own window's scales (from play, #1236: "having a live resize rather
 *  than a debounced, gives a AAA game feeling"), the label atlas emptied `emptied` times through the whole drag (a
 *  new scale keeps every text painted, drawn stretched till it's painted again: emptied, each was every text of the
 *  UI painted in one frame) and `sets` of the bar's pieces shown (made once a scale has stood a moment, those of
 *  another scale stretched meanwhile); the textures made and never let go through the drag at most `keptSizes`
 *  times the most one frame made: kept, a size's targets filled the GPU's memory (#1236: 36 textures a size, none
 *  let go, the drag after a drag waited 80 ms a frame); and at most `remade` of its frames making the scene's targets
 *  again (`REMADE_TEXTURES` or more: kept while the size moves, grown with room past what's wanted, src/engine/
 *  heldScene.ts; made at every size, the GPU waited 30 to 40 ms a frame on the lent laptops, a still frame 4); and
 *  `movingMade` of the bar's pieces sculpted while the size moves (made the whole drag long, a scale a moment, 8 to
 *  20 ms of a core a frame in a real window dragged hard: #1236, `npm run stalls -- --scenario drag`); and the
 *  scales told the page's stylesheet `movingStyled` times while it moves (each written restyled the whole page,
 *  4 to 6 ms of a dragged frame there) */
export const DRAG_LIMITS = {
  over: 3.5, slack: 4, emptied: 0, sets: 3, keptSizes: 1, remade: 0.1, movingMade: 0, movingStyled: 0,
};

/** the textures a frame makes once it makes the scene's targets again: the outline's mask alone follows the screen
 *  every frame, and an atlas grown one more */
export const REMADE_TEXTURES = 3;

/** The median of `values` (0 of none). */
export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/** The greatest of `values` (0 of none). */
export function most(values: number[]): number {
  return values.reduce((greatest, value) => Math.max(greatest, value), 0);
}

/** The page's work in `frame` (ms): the browser's turn with the window put on its size, and the game's frame. */
export function pageWork(frame: DragFrame): number {
  return frame.turn + frame.frame;
}

/** The textures a drag made and never let go, if more than `DRAG_LIMITS.keptSizes` of its sizes' (a frame that
 *  counted none, a commit's whose page counts nothing, judges nothing). */
function keptProblems(read: DragRead): string[] {
  const made = read.drag.map((frame) => frame.texelsMade ?? 0);
  const kept = read.drag.reduce((sum, frame) => sum + (frame.texelsMade ?? 0) - (frame.texelsFreed ?? 0), 0);
  const keptMost = most(made) * DRAG_LIMITS.keptSizes;
  if (kept <= keptMost) return [];
  const textures = read.drag.reduce((sum, frame) => sum + (frame.texturesMade ?? 0) - (frame.texturesFreed ?? 0), 0);
  return [`${read.place}: the drag kept ${textures} textures it made (${kept.toFixed(1)} M texels), never let go `
    + `(${keptMost.toFixed(1)} M at the most, a size's)`];
}

/** The frames of a drag that made the scene's targets again, if more than `DRAG_LIMITS.remade` of them (a commit
 *  whose page counts no texture judges nothing). */
function remadeProblems(read: DragRead): string[] {
  const remade = read.drag.filter((frame) => (frame.texturesMade ?? 0) >= REMADE_TEXTURES).length;
  const remadeMost = Math.floor(read.drag.length * DRAG_LIMITS.remade);
  if (remade <= remadeMost) return [];
  return [`${read.place}: ${remade} of the drag's ${read.drag.length} frames made the scene's targets again `
    + `(${remadeMost} at the most: kept while the size moves)`];
}

/** What's wrong with what a place's drag read. */
export function dragProblems(read: DragRead): string[] {
  const problems: string[] = [];
  const stillWork = median(read.still.map(pageWork));
  const dragWork = median(read.drag.map(pageWork));
  const workMost = stillWork * DRAG_LIMITS.over + DRAG_LIMITS.slack;
  if (dragWork > workMost) {
    problems.push(`${read.place}: a dragged frame took ${dragWork.toFixed(1)} ms of the page's work, a still one `
      + `${stillWork.toFixed(1)} (${workMost.toFixed(1)} at the most)`);
  }
  const stillGpu = median(read.still.map((frame) => frame.gpu));
  const dragGpu = median(read.drag.map((frame) => frame.gpu));
  const gpuMost = stillGpu * DRAG_LIMITS.over + DRAG_LIMITS.slack;
  if (dragGpu > gpuMost) {
    problems.push(`${read.place}: a dragged frame waited ${dragGpu.toFixed(1)} ms for the GPU, a still one `
      + `${stillGpu.toFixed(1)} (${gpuMost.toFixed(1)} at the most)`);
  }
  const emptied = read.drag.reduce((sum, frame) => sum + frame.emptied, 0);
  if (emptied > DRAG_LIMITS.emptied) {
    problems.push(`${read.place}: the drag emptied the label atlas ${emptied} times, every text painted again `
      + `each time (${DRAG_LIMITS.emptied} at the most: a new scale keeps what's painted, drawn stretched)`);
  }
  const unfitted = read.drag.filter((frame) => frame.fitted === false).length;
  if (!read.paced && unfitted) {
    problems.push(`${read.place}: ${unfitted} frames of the drag were drawn at a scale not their window's`);
  }
  problems.push(...keptProblems(read));
  problems.push(...remadeProblems(read));
  if (!read.paced && read.setsMade > DRAG_LIMITS.sets) {
    problems.push(`${read.place}: ${read.setsMade} sets of the bar's pieces were shown through the drag `
      + `(${DRAG_LIMITS.sets} at the most)`);
  }
  if ((read.movingMade ?? 0) > DRAG_LIMITS.movingMade) {
    problems.push(`${read.place}: ${read.movingMade} of the bar's pieces were sculpted while the size moved `
      + `(${DRAG_LIMITS.movingMade} at the most: made once it stands)`);
  }
  if ((read.movingStyled ?? 0) > DRAG_LIMITS.movingStyled) {
    problems.push(`${read.place}: the page's scales were written ${read.movingStyled} times while the size moved `
      + `(${DRAG_LIMITS.movingStyled} at the most: written once it stands)`);
  }
  if (read.after.unfitted) {
    problems.push(`${read.place}: ${read.after.unfitted} once the last size stood`);
  }
  if (read.after.unpainted) {
    problems.push(`${read.place}: ${read.after.unpainted} texts were left unpainted once the last size stood`);
  }
  if (read.after.making) {
    problems.push(`${read.place}: the bar's pieces were still being made once the last size stood`);
  }
  if (read.after.scale !== read.scaleBefore) {
    problems.push(`${read.place}: the HUD's scale was ${read.after.scale} once the last size stood, `
      + `${read.scaleBefore} at the same size before the drag`);
  }
  return problems;
}
