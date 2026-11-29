// Facelab's views from several angles at once (angles.py until #975): a face judged from the front alone went wrong
// from the side, and the owner had to ask for the other views again and again. One sheet, three columns (front,
// three-quarter, side) and three rows: the reference, ours in clay, ours painted. The reference's side is faced to the
// picture's left, as ours is. Each picture is shown whole, square, at one size: the renders frame the head alike, so
// the rows compare at a glance (the measures are in the other sheets). Writes sheet-angles.png.

import { labelled } from './draw';
import { joinPath, needPicture, writePicture } from './files';
import { Mask } from './mask';
import { mean, median } from './numeric';
import { aboveEachOther, besideEachOther, crop, flipLeftRight, type Picture } from './picture';
import { resize } from './resample';

/** a tile's side, px */
const TILE = 520;

/** What the angles' sheet is given. */
export interface AnglesOptions {
  prefix: string;
  out: string;
  /** the three-quarter's turn and the side's, ours shown at them */
  az34: number;
  sideAz: number;
}

/** the picture cropped square about its middle and scaled to a tile */
function square(picture: Picture): Picture {
  const side = Math.min(picture.width, picture.height);
  const y0 = Math.floor((picture.height - side) / 2);
  const x0 = Math.floor((picture.width - side) / 2);
  return resize(crop(picture, x0, y0, x0 + side, y0 + side), TILE, TILE, 'area');
}

/** a side view faced to the picture's left: its outline (against the top rows' background) reaching further left */
function facedLeft(picture: Picture): Picture {
  const background = [0, 1, 2].map((ch) => {
    const values: number[] = [];
    for (let i = 0; i < picture.width * 8; i++) values.push(picture.data[i * 3 + ch]);
    return median(values);
  });
  const rows = Math.floor((picture.height * 2) / 3);
  const upper = Mask.where(picture.width, rows, (i) => Math.hypot(picture.data[i * 3] - background[0],
    picture.data[i * 3 + 1] - background[1], picture.data[i * 3 + 2] - background[2]) > 30);
  const filledRows: number[] = [];
  const columns = new Set<number>();
  for (let y = 0; y < rows; y++) {
    const on = upper.columnsOn(y);
    if (on.length) filledRows.push(y);
    for (const x of on) columns.add(x);
  }
  if (!columns.size) return picture;
  const middle = (Math.min(...columns) + Math.max(...columns)) / 2;
  // (the face side is the one the nose reaches out to: more of the outline's extreme columns there, below the crown)
  const band = filledRows.filter((y) => y >= filledRows[0] + Math.floor((filledRows.at(-1)! - filledRows[0]) / 3));
  const left = mean(band.map((y) => upper.columnsOn(y)[0]));
  const right = mean(band.map((y) => upper.columnsOn(y).at(-1)!));
  return right - middle > middle - left ? flipLeftRight(picture) : picture;
}

/** The angles' sheet: the reference, ours in clay and ours painted from the front, the three-quarter and the side. */
export async function angles(options: AnglesOptions): Promise<string> {
  const { prefix, out, az34, sideAz } = options;
  const read = (path: string) => needPicture(path, 'angles');
  const rows: Array<[string, Picture[]]> = [
    ['reference', [
      await read(`${prefix}front.png`),
      await read(`${prefix}34.png`),
      facedLeft(await read(`${prefix}side.png`)),
    ]],
    ['ours in clay', [await read(joinPath(out, 'ours-clay.png')), await read(joinPath(out, `turn-clay-${az34}.png`)),
      await read(joinPath(out, `turn-clay-${sideAz}.png`))]],
    ['ours painted', [await read(joinPath(out, 'ours.png')), await read(joinPath(out, `turn-${az34}.png`)),
      await read(joinPath(out, `turn-${sideAz}.png`))]],
  ];
  const views = ['front', 'three-quarter', 'side'];
  const sheet = aboveEachOther(rows.map(([name, pictures]) =>
    besideEachOther(pictures.map((picture, i) => labelled(square(picture), `${name}: ${views[i]}`, true)))));
  const path = joinPath(out, 'sheet-angles.png');
  await writePicture(path, sheet);
  return `angles: ${path}`;
}
