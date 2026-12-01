// Facelab's analysis page: the stages the harness runs in it (session.mjs `run(stage, options)`), each taking one
// options object and writing its sheets and report lines into the output folder (what the Python stages did until
// #975: compare.py, points.py, turn.py, outline.py, angles.py, annotate.py, recon.py, dense.py, sidemap.py).

import { COMPARE_SEARCH, findLandmarks, useModels as useDetectorModels } from './detector';
import { needPicture } from './files';
import { useFaceModel } from './recon/bfm';
import { useReconModels } from './recon/index';

/** Where the face models are (tools/facelab/models). */
export function useModels(folder: string): void {
  useDetectorModels(folder);
  useFaceModel(folder);
  useReconModels(folder);
}

/** A picture's 478 landmarks as the comparison finds them (null when no face is found): to look at one by hand. */
export async function landmarksOf(options: { path: string }): Promise<number[][] | null> {
  return findLandmarks(await needPicture(options.path, 'landmarks'), COMPARE_SEARCH);
}

export { angles } from './angles';
export { annotateGrid, annotateShow } from './annotate';
export { canaryCheck, makeCanary } from './canary';
export { compare } from './compare/index';
export { dense } from './dense/index';
export { comparePoints as points } from './points';
export { recon } from './recon/index';
export { sidemap } from './dense/sidemap';
export { sideOutline } from './sideOutline';
export { turn } from './turn';
