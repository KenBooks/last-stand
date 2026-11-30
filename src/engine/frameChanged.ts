// Whether what the engine draws over the world (the UI's panels, the labels and their atlas) changed since its
// frame was last drawn: a paused solo game whose frame changed in nothing is left as drawn (`core/stillFrame.ts`).

/** what over the world changed first since the frame was last drawn, '' for nothing */
let changed = 'the first frame';

/** Something the engine draws over the world changed (`what`, said by a harness, worked out only for the frame's
 *  first change): the next frame is drawn. */
export function overChanged(what: string | (() => string)): void {
  if (!changed) changed = typeof what === 'string' ? what : what();
}

/** What over the world changed first since this was last asked, '' for nothing. */
export function takeOverChanged(): string {
  const was = changed;
  changed = '';
  return was;
}
