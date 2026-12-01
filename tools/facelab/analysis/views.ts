// Facelab's reference views (views.py until #975), read alike: a side view facing the picture's right is mirrored to
// face its left, as ours does. The side's profile is read from the picture's left edge (turn.ts, recon), so a
// right-facing reference gave the frame's edge in every row (a constant 95 mm ahead of the eye) and a fitted turn of
// 120 degrees. Which way it faces comes from its landmarks: the nose's tip ahead of the eyes. With no face found, the
// picture is kept as it is.

import { findLandmarks, TURN_SEARCH } from './detector';
import { readPicture } from './files';
import { flipLeftRight, type Picture } from './picture';

/** A reference view as read: front, 34 or side. */
export type ViewName = 'front' | '34' | 'side';

/** whether a view's face points to the picture's right: its nose's tip right of its eyes */
export function facesRight(landmarks: number[][]): boolean {
  const eyesX = (landmarks[468][0] + landmarks[473][0]) / 2;
  return landmarks[1][0] > eyesX;
}

/** A reference view (a right-facing side mirrored), or null when there is no such file. */
export async function readView(path: string, name: ViewName): Promise<Picture | null> {
  const picture = await readPicture(path);
  if (!picture || name !== 'side') return picture;
  const landmarks = await findLandmarks(picture, TURN_SEARCH);
  return landmarks && facesRight(landmarks) ? flipLeftRight(picture) : picture;
}
