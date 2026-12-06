// Stretches of frames shown with draws left out, after the loading screen has left: a draw whose pipeline is still
// compiling is left out of its frame (pipelinesAside.ts), the sky's pale clear in its place, and a player sees a
// white or half-built scene filling in. From the owner, on a PR's preview: "I saw a white screen, then it slowly
// started populating", which no check here brought back (a busy GPU process as a new build's shaders compiled, most
// likely) and no report said: the boot's watch read its first 120 frames alone, under a second at 144 a second. Each
// stretch is a note among the boot's (`PIPELINES.notes`, which a report carries): when it began, how long it lasted,
// how many frames, the most draws left out of one and what they were. Pure, no imports: Node runs its unit test
// (tools/lab/test/leftOutWatch.test.mjs).

/** a note among the boot's: the page's time in ms, and its words */
export type Note = [number, string];

/** A stretch of frames shown with draws left out. */
export interface Stretch {
  /** the page's time at its first and its last frame with a draw left out (ms) */
  began: number;
  last: number;
  /** its frames with a draw left out */
  frames: number;
  /** the most draws left out of one of them */
  most: number;
  /** what its first frame was drawn without, and its latest read (`SAID_EVERY`) */
  without: string;
  withoutLast: string;
  /** whether it has ended: `WHOLE_ENDS` frames in a row drawn whole */
  over: boolean;
  /** its note among the boot's, rewritten as it goes on, so a report sent meanwhile has it */
  note: Note;
}

/** the frames drawn whole in a row that end a stretch (a frame or two whole between two pipelines is one stretch) */
export const WHOLE_ENDS = 30;
/** the stretches a page notes at most: a report's notes stay short whatever a session does */
export const NOTED_MOST = 8;
/** the frames between two rewrites of an open stretch's note, and two reads of what it's drawn without */
export const SAID_EVERY = 30;

/** What the page's frames were shown without so far: its stretches noted, and how many came after `NOTED_MOST`. */
export const LEFT_OUT = { stretches: [] as Stretch[], unnoted: 0 };

/** the stretch going on, and the frames drawn whole since its last frame with a draw left out */
let open: Stretch | null = null;
let whole = 0;

/** A stretch in a note's words. */
export function stretchSaid(stretch: Stretch): string {
  const lasted = Math.round(stretch.last - stretch.began);
  const span = stretch.over ? `over ${lasted} ms` : `over ${lasted} ms so far`;
  const later = stretch.withoutLast && stretch.withoutLast !== stretch.without ? `, later ${stretch.withoutLast}` : '';
  return `(shown with draws left out: ${stretch.frames} frames ${span}, ${stretch.most} draws at most, `
    + `without ${stretch.without || 'nothing named'}${later})`;
}

/** The watch begun again, its stretches forgotten (a harness's, and the unit test's). */
export function watchLeftOut(): void {
  LEFT_OUT.stretches.length = 0;
  LEFT_OUT.unnoted = 0;
  open = null;
  whole = 0;
}

/** A stretch begun at `now`, noted among `notes` while the page has room for it. */
function begun(now: number, without: string, notes: Note[]): Stretch {
  const note: Note = [Math.round(now), ''];
  const stretch: Stretch = { began: now, last: now, frames: 0, most: 0, without, withoutLast: '', over: false, note };
  if (LEFT_OUT.stretches.length < NOTED_MOST) {
    LEFT_OUT.stretches.push(stretch);
    notes.push(note);
  } else {
    LEFT_OUT.unnoted++;
  }
  return stretch;
}

/**
 * A frame shown at `now` with `unready` draws left out for a pipeline still compiling (0: drawn whole), `without`
 * naming what they were (asked only as a stretch begins and every `SAID_EVERY` frames of one). A stretch begins at
 * a frame with a draw left out and ends once `WHOLE_ENDS` frames in a row are whole; its note is among `notes`
 * from its first frame.
 */
export function frameShown(now: number, unready: number, without: () => string, notes: Note[]): void {
  if (unready <= 0) {
    if (!open) return;
    whole++;
    if (whole < WHOLE_ENDS) return;
    open.over = true;
    open.note[1] = stretchSaid(open);
    open = null;
    return;
  }
  whole = 0;
  if (!open) open = begun(now, without(), notes);
  open.frames++;
  open.last = now;
  open.most = Math.max(open.most, unready);
  if (open.frames % SAID_EVERY !== 1) return;
  if (open.frames > 1) open.withoutLast = without();
  open.note[1] = stretchSaid(open);
}
