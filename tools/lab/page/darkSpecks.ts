// Dark specks in a frame (`lab upscale`): pixels with no light in them among lit ones. Nothing the game draws is a
// lone black dot on lit ground, so one is a pixel shaded wrong: a colour that came out under none, a NaN the post
// chain made black, a draw left out. A dark place (a doorway, a night's shadow) is dark all round and a dark line (a
// letter's outline, a gap between boards, a thin shadow) runs on through the ring round it: neither is counted.

/** A frame's bytes as a canvas holds them, four a pixel, rows from the top. */
export interface SpeckPixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** the most light a speck's pixel has, its brightest channel of 255 */
export const SPECK_DARK = 12;
/** the least light of every point of the ring round a pixel for the pixel to be a speck among lit ones, of 255 */
export const SPECK_LIT = 40;
/** the ring's points round a pixel, as steps of its reach across and down */
const RING: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

/** A pixel's light: its brightest channel, of 255. */
function lightAt(frame: SpeckPixels, column: number, row: number): number {
  const at = (row * frame.width + column) * 4;
  return Math.max(frame.data[at]!, frame.data[at + 1]!, frame.data[at + 2]!);
}

/** The least light of the ring `reach` pixels from a pixel, of 255; -1 where the ring leaves the frame. */
function ringLight(frame: SpeckPixels, column: number, row: number, reach: number): number {
  let least = 255;
  for (const [across, down] of RING) {
    const ringColumn = column + across * reach;
    const ringRow = row + down * reach;
    if (ringColumn < 0 || ringRow < 0 || ringColumn >= frame.width || ringRow >= frame.height) return -1;
    least = Math.min(least, lightAt(frame, ringColumn, ringRow));
  }
  return least;
}

/** How many of a frame's pixels from the row `fromRow` down are dark specks: no light in them, and the ring `reach`
 *  pixels from them lit all round. A speck of a scene drawn at a share of the screen's pixels is as many screen
 *  pixels wide as the scaling, so its ring is read past that (`reachFor`). */
export function darkSpecks(frame: SpeckPixels, reach: number, fromRow = 0): number {
  let specks = 0;
  for (let row = Math.max(reach, fromRow); row < frame.height - reach; row++) {
    for (let column = reach; column < frame.width - reach; column++) {
      if (lightAt(frame, column, row) > SPECK_DARK) continue;
      if (ringLight(frame, column, row, reach) >= SPECK_LIT) specks += 1;
    }
  }
  return specks;
}

/** How far from a pixel its ring is read in a scene at `share` of the screen's pixels each way: past a scene pixel's
 *  width on the screen and the laying's soft edge. */
export function reachFor(share: number): number {
  return Math.ceil(1 / share) + 2;
}
