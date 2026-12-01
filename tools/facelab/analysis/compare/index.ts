// Facelab's comparison (compare.py until #975): a render of a hero's head against a reference picture, feature by
// feature, in the order its report reads. Writes the sheets and report.txt / report.json into the output folder.

import { appendText, joinPath, writeBytes } from '../files';
import { appearance } from './appearance';
import { loadComparison } from './context';
import { featureSheets, reportProportions } from './features';
import { appearanceFrame } from './frame';
import { hairLook } from './hairLook';
import { brows, faceOutline, faceSides, hairOutline } from './outlines';
import { claySheet, eyeShapes, hooding, meshShape, shading, viewsSheet } from './shape';

/** What the comparison is given. */
export interface CompareOptions {
  /** the reference picture */
  reference: string;
  /** the output folder, with our renders in it */
  out: string;
  /** the run's tag, at the report's head */
  tag: string;
}

/** The comparison run: its sheets and report written; the report's text. */
export async function compare(options: CompareOptions): Promise<string> {
  const c = await loadComparison(options.reference, options.out, options.tag);
  reportProportions(c);
  await featureSheets(c);
  await hairOutline(c);
  const outline = await faceOutline(c);
  await faceSides(c, outline);
  brows(c);
  const frame = appearanceFrame(c);
  const forehead = await appearance(c, frame);
  await hairLook(c, frame);
  shading(c, frame, forehead.foreheadRef, forehead.foreheadOurs);
  hooding(c);
  await meshShape(c);
  eyeShapes(c);
  await viewsSheet(c);
  await claySheet(c);
  const text = c.report.text();
  await writeBytes(joinPath(c.out, 'report.txt'), text);
  await writeBytes(joinPath(c.out, 'report.json'), JSON.stringify(c.json, null, 1));
  return text;
}

/** Text added to the end of the output folder's report. */
export async function appendReport(out: string, text: string): Promise<void> {
  await appendText(joinPath(out, 'report.txt'), text);
}
