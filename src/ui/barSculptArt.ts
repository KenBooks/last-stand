// The bottom bar's sculpted pieces as the game paints them (`barPieces.ts` makes them, in a worker): each kept as a
// canvas at the pixels it was made for, painted into a panel's picture, and made again once the screen's scale has
// settled on another (a window being dragged to a size, or gone full screen, paints the pieces it has, stretched,
// meanwhile). A piece not made yet paints nothing. The pieces made are shown as a set, all in one frame, once every
// one asked for has come (`showSet`; `pieceKey` changes for each): shown as each came, the bar was drawn in pieces
// for a second as it first showed and after every change of the window's size (from play: "when it first appears,
// it shows in pieces, rather than whole").
import { USUAL_SLOTS, pieceSize, sculptPiece, slotsName, type Piece, type PieceName } from './barPieces.ts';
import { paintWhole } from './kit/kitCounts';
import type { Panel } from './kit/panel';
import { BLOOD, TIDE, emptyTube, tubeColumn } from './sculpt/glass.ts';
import { waitsFor } from './kit/svgArt';

type Paint = (c: CanvasRenderingContext2D, scale: number) => void;

/** A piece as made: for which pixels a px of the HUD, how many times it's been made. */
interface Made { ratio: number; canvas: HTMLCanvasElement; version: number }

/** how long a new scale must stand before its pieces are made (ms: a window's edge being dragged) */
const SETTLE_MS = 200;
/** how far into a mirrored piece its run's column is read (px of the HUD: past the reach of a thrown shadow) */
const RAIL_CLEAR = 8;

const made = new Map<PieceName, Made>();
/** the pieces come from their maker and not yet shown: the next set */
const coming = new Map<PieceName, { ratio: number; canvas: HTMLCanvasElement }>();
/** how many sets have been shown (the lab's: a change of the screen is one) */
let sets = 0;
/** what waits for every piece asked for (the loading screen's wait) */
const waiting: (() => void)[] = [];
/** A lab canary's: each piece shown as it comes, as before (`lab resize --hud --canary`). */
export const SCULPT_PLANT = { piecemeal: false };
/** the pixels each piece is wanted at, and those it's being made at now */
const wanted = new Map<PieceName, number>();
const making = new Map<PieceName, number>();
/** what waits for the pieces being made (the lab's wait: a worker answers on the browser's time) */
let settled: (() => void) | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let worker: Worker | null | undefined;

/** `pixels` as a canvas `w` by `h`. */
function canvasOf(pixels: Uint8ClampedArray, w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext('2d');
  if (context) {
    const image = context.createImageData(w, h);
    image.data.set(pixels);
    context.putImageData(image, 0, 0);
  }
  return canvas;
}

/** The pieces come since the last set are shown, each painted again by its panels in the frame after. */
function showSet(): void {
  if (!coming.size) return;
  for (const [name, piece] of coming) {
    made.set(name, { ...piece, version: (made.get(name)?.version ?? 0) + 1 });
  }
  coming.clear();
  sets++;
}

/** A piece come from its maker: kept for the next set, unless the screen has moved on to other pixels since. The
 *  set is shown once nothing more is asked for. */
function take(name: PieceName, ratio: number, piece: Piece): void {
  making.delete(name);
  if (wanted.get(name) === ratio) {
    wanted.delete(name);
    coming.set(name, { ratio, canvas: canvasOf(piece.pixels, piece.w, piece.h) });
  }
  ask();
  const done = !wanted.size && !making.size;
  if (done || SCULPT_PLANT.piecemeal) showSet();
  if (!done) return;
  settled?.();
  settled = null;
  for (const resolve of waiting.splice(0)) resolve();
}

/** How many sets of pieces have been shown, and whether one is being made (the lab's: `lab resize --hud`). */
export function sculptedSets(): { sets: number; making: boolean } {
  return { sets, making: wanted.size > 0 || making.size > 0 };
}

/** how long the loading screen waits for the bar's pieces at the most (ms): past it a slow device's bar shows a
 *  little after its lobby, whole all the same, sooner than its load is any longer */
const READY_MOST_MS = 1500;

/** How the loading screen's wait went (the lab's, `lab resize --hud`): whether it was waited at all, and whether
 *  a set of pieces was made and none was still to come as the wait ended. */
export const BAR_BOOT = { waited: false, whole: false };

/** Once every piece asked for is made (`prepareBarPieces`, as the game loads), or `READY_MOST_MS` have gone: the
 *  loading screen waits for it, so the bar is whole the first time it shows. */
export async function barPiecesReady(): Promise<void> {
  if (wanted.size || making.size) {
    await new Promise<void>((resolve) => {
      waiting.push(resolve);
      setTimeout(resolve, READY_MOST_MS);
    });
  }
  BAR_BOOT.waited = true;
  BAR_BOOT.whole = sets > 0 && !wanted.size && !making.size;
}

/** The worker that makes the pieces, or none where there can't be one (they're made here then, one a task). */
function maker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./barSculpt.worker.ts', import.meta.url), { type: 'module', name: 'bar-sculpt' });
    worker.onmessage = (e: MessageEvent<Piece & { name: PieceName; ratio: number }>) => {
      take(e.data.name, e.data.ratio, e.data);
    };
    worker.onerror = () => {
      worker = null;
      making.clear();
      ask();
    };
  } catch {
    worker = null;
  }
  return worker;
}

/** Every piece wanted and not being made is asked for. */
function ask(): void {
  for (const [name, ratio] of wanted) {
    if (making.has(name)) continue;
    making.set(name, ratio);
    const by = maker();
    if (by) by.postMessage({ name, ratio });
    else setTimeout(() => take(name, ratio, sculptPiece(name, ratio)), 0);
  }
}

/** `name` is wanted at `ratio` pixels a px of the HUD: asked for at once where there's none of it yet, once the
 *  scale has stood a moment otherwise. */
function want(name: PieceName, ratio: number): void {
  if (made.get(name)?.ratio === ratio || coming.get(name)?.ratio === ratio) return;
  if (wanted.get(name) === ratio || making.get(name) === ratio) return;
  if (!settled) waitsFor(new Promise<void>((resolve) => (settled = resolve)));
  wanted.set(name, ratio);
  if (timer !== null) clearTimeout(timer);
  const fresh = [...wanted.keys()].some((piece) => !made.has(piece));
  timer = setTimeout(() => {
    timer = null;
    ask();
  }, fresh ? 0 : SETTLE_MS);
}

/** The pieces a desktop's bar shows, asked for ahead at `ratio` pixels a px of the HUD (as the game loads). */
export function prepareBarPieces(ratio: number): void {
  if (!(ratio > 0)) return;
  for (const side of ['L', 'R'] as const) {
    const kinds = ['metal', 'empty', 'liquid', 'surface', 'shine'] as const;
    for (const kind of kinds) want(`${kind}${side}`, ratio);
  }
  want(slotsName(USUAL_SLOTS), ratio);
}

/** A picture's key for `name` as it stands now: another once it's made, or made again. */
const pieceKey = (name: PieceName): string => `sculpt-${name}@${made.get(name)?.version ?? 0}`;

/** A hair under a pixel: a size in px of the HUD that is `n` pixels less this, times its ratio, rounds up to `n`. */
const HAIR = 0.01;

/** The piece `name`'s size as a picture (px of the HUD): its box until it's made, then its pixels' own, which are its
 *  box rounded up to whole pixels. A picture is painted into those pixels and drawn stretched over its panel's box:
 *  in a panel of the box's size it's squeezed by a part of a pixel in all, which blurs every row some and its last
 *  rows by half a pixel, and the mouldings' runs, cut from a piece's rows, stepped where they left it. */
function wholeSize(name: PieceName): { w: number; h: number } {
  const piece = made.get(name);
  if (!piece) return pieceSize(name);
  return { w: (piece.canvas.width - HAIR) / piece.ratio, h: (piece.canvas.height - HAIR) / piece.ratio };
}

/** A panel's picture made of a piece: which, the key it was last painted under, and how it's painted. */
interface Shown { piece: PieceName; key: string; show: () => string }

/** The panels showing pictures made of the pieces: each is painted again as its piece is made (`follow`, each
 *  frame), so a panel made before its piece shows it once it's come, and a new scale's pieces as they're ready. A
 *  frame in which any is painted again paints them all (`paintWhole`): a set's pictures, held to the frame's
 *  paints, came over two or three frames. */
export class SculptedPictures {
  private readonly shown: Shown[] = [];

  /** `panel` shows the whole of `piece`. With `sized`, the panel and its picture are as large as the piece's pixels
   *  once it's made (`wholeSize`), so it's drawn a pixel a pixel: for metalwork, whose runs are cut from its rows.
   *  Without, the panel keeps the size it was given and the picture is drawn into it (an orb's glass, whose layers
   *  must keep one box). */
  show(panel: Panel, piece: PieceName, sized = true): void {
    const show = (): string => {
      const key = pieceKey(piece);
      const { w, h } = sized ? wholeSize(piece) : pieceSize(piece);
      if (sized) panel.style({ width: w, height: h });
      panel.picture(key, w, h, paintPiece(piece), true);
      return key;
    };
    this.shown.push({ piece, key: show(), show });
    paintWhole();
  }

  /** `panel` shows a moulding run `length` long from where `piece` ends (`paintRun`): the piece's `rows`, moved
   *  onto its own pixel rows once it's made, where `lay` then puts the panel (its top from the piece's, its height).
   *  A run a part of a pixel off its piece's rows is a step in the moulding where the two meet. `run` says how long
   *  it is and how much of each end lies under another picture. The panel is made a whole count of pixels wide
   *  (`wholeLength`): its picture squeezed into less, the far end's lap moved by up to a pixel and left a hairline
   *  down the energy's rails, whose lapped end is the far one. */
  run(panel: Panel, piece: PieceName, last: boolean, rows: Rows, run: Run, lay: (y: number, h: number) => void): void {
    const show = (): string => {
      const ratio = made.get(piece)?.ratio;
      const whole = ratio ? wholeRows(rows, ratio) : rows;
      lay(whole.y, whole.h);
      const drawn = ratio ? wholeLength(run.length, ratio) : run.length;
      panel.style({ width: drawn });
      const key = pieceKey(piece);
      const named = `${key}run${rows.y}x${run.length}l${run.start}r${run.end}`;
      panel.picture(named, drawn, whole.h, paintRun(piece, last, whole, run, drawn), true);
      return key;
    };
    this.shown.push({ piece, key: show(), show });
    paintWhole();
  }

  /** Every picture whose piece was made since it was painted, painted again. */
  follow(): void {
    let again = false;
    for (const picture of this.shown) {
      if (pieceKey(picture.piece) === picture.key) continue;
      picture.key = picture.show();
      again = true;
    }
    if (again) paintWhole();
  }

  /** Its panels are gone. */
  clear(): void {
    this.shown.length = 0;
  }
}

/** `name` painted across its box (`pieceSize`). */
function paintPiece(name: PieceName): Paint {
  return (c, scale) => {
    want(name, scale);
    const piece = made.get(name);
    if (!piece) return;
    const { w, h } = pieceSize(name);
    // (at the pixels it was made for it lands a pixel a pixel)
    const same = piece.ratio === scale;
    c.drawImage(piece.canvas, 0, 0, same ? piece.canvas.width / scale : w, same ? piece.canvas.height / scale : h);
  };
}

/** Rows of a piece: from its top, and how many (px of the HUD). */
export interface Rows { y: number; h: number }

/** `rows` moved onto the pixel rows of a piece made at `ratio` pixels a px of the HUD. */
function wholeRows(rows: Rows, ratio: number): Rows {
  return { y: Math.round(rows.y * ratio) / ratio, h: Math.ceil(rows.h * ratio) / ratio };
}

/** A run's length, and how much of its start and of its end lies under another picture (px of the HUD). `fromEnd`:
 *  its panel is laid from its end (the energy's rails, from the right), so the part of a pixel it grows by to be
 *  whole pixels long is at its start. */
export interface Run { length: number; start: number; end: number; fromEnd?: boolean }

/** `length` grown to a whole count of pixels at `ratio` (less a hair, as `wholeSize`). */
function wholeLength(length: number, ratio: number): number {
  return (Math.ceil(length * ratio) - HAIR) / ratio;
}

/** how much of a lapped end a run keeps (pixels): the other picture's last half pixel fades (it is sampled against
 *  the atlas's clear gutter). At 1.5 the shadows of both lay on each other over a pixel and a half, a dark tick at
 *  4K; at 0.5 the two fades left a faint line down the rail. Kept on the solid rows alone (`softRows`): a soft
 *  shadow's row drawn twice over that pixel was still a 1 px notch under each rail, which a reviewer found at 3x. */
const LAP_KEPT = 1;

/** Rows of a picture: the first and how many (pixels). */
interface RowSpan { from: number; count: number }

/** A moulding run from where the piece `name` ends: its `rows` of its last column, or of its first where the piece
 *  is a mirrored one (`last` false), drawn along `run`. What of it lies under another picture is left clear but a
 *  sliver at its end: drawn whole there, the shadows of both lay on each other, a dark tick under the moulding.
 *  It is drawn `drawn` long (the run's length in whole pixels), its ends where the run's own are. */
function paintRun(name: PieceName, last: boolean, rows: Rows, run: Run, drawn: number): Paint {
  const length = drawn;
  const first = run.fromEnd ? drawn - run.length : 0;
  return (c, scale) => {
    want(name, scale);
    const piece = made.get(name);
    if (!piece) return;
    // (a mirrored piece's first columns are short of the shadows thrown from past its edge)
    const column = last ? piece.canvas.width - 1 : Math.ceil(RAIL_CLEAR * piece.ratio);
    if (piece.ratio !== scale) {
      // (a piece of another scale, until this one's is made: stretched, smoothed)
      c.drawImage(piece.canvas, column, rows.y * piece.ratio, 1, rows.h * piece.ratio, 0, 0, length, rows.h);
      return;
    }
    // (the piece's own pixel rows, each copied whole: `wholeRows`)
    const from = Math.round(rows.y * scale);
    const count = Math.min(Math.round(rows.h * scale), piece.canvas.height - from);
    c.imageSmoothingEnabled = false;
    c.drawImage(piece.canvas, column, from, 1, count, 0, 0, length, count / scale);
    c.imageSmoothingEnabled = true;
    const kept = LAP_KEPT / scale;
    const startsAt = first + run.start;
    const endsAt = first + run.length - run.end;
    if (run.start > kept) c.clearRect(0, 0, startsAt - kept, rows.h + 1);
    if (run.end > kept) c.clearRect(endsAt + kept, 0, run.end + 1, rows.h + 1);
    for (const soft of softRows(piece.canvas, column, from, count)) {
      const y = soft.from / scale;
      const h = soft.count / scale;
      if (run.start > kept) c.clearRect(startsAt - kept, y, kept, h);
      if (run.end > kept) c.clearRect(endsAt, y, kept, h);
    }
  };
}

/** a pixel this opaque is solid: drawn twice it's the same */
const SOLID = 250;

/** The stretches of `count` rows from `from` down `canvas`'s `column` that aren't solid (soft shadows, a moulding's
 *  antialiased edge): drawn twice they darken, so a run keeps none of its lap on them (`LAP_KEPT`). */
function softRows(canvas: HTMLCanvasElement, column: number, from: number, count: number): RowSpan[] {
  const pixels = canvas.getContext('2d')?.getImageData(column, from, 1, count).data;
  const spans: RowSpan[] = [];
  if (!pixels) return spans;
  let open: RowSpan | null = null;
  for (let row = 0; row < count; row++) {
    const soft = pixels[row * 4 + 3] < SOLID;
    if (soft && !open) {
      open = { from: row, count: 0 };
      spans.push(open);
    }
    if (soft && open) open.count++;
    if (!soft) open = null;
  }
  return spans;
}

/** A bar's glass `w` by `h`, full of `side`'s liquid or empty, `bright` times as bright (low health's pulse). */
export function paintTube(side: 'L' | 'R', w: number, h: number, full: boolean, bright = 1): Paint {
  return (c, scale) => {
    const hue = side === 'L' ? BLOOD : TIDE;
    const count = Math.max(1, Math.round(h * scale));
    const column = canvasOf(full ? tubeColumn(count, hue) : emptyTube(count, hue), 1, count);
    c.filter = bright === 1 ? 'none' : `brightness(${bright})`;
    c.imageSmoothingEnabled = false;
    c.drawImage(column, 0, 0, 1, count, 0, 0, w, h);
    c.imageSmoothingEnabled = true;
    c.filter = 'none';
  };
}
