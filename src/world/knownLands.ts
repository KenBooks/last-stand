// The library's framed chart of the Known Lands (world/houses/library.ts hangs it between the hearth and the case by
// the front): Kenneth's own painting of the lands, the Crypt, the Thornwood and Wardenhollow between them, shipped as
// it is (world/pictures/known-lands.webp: an exception to "everything is procedural" the owner made, as for the skill
// icons, world/pictures/AGENTS.md). It's decoded before the rooms are built (`readyKnownLands`, awaited by
// world/houses.ts through the library's `ready`), so it's on the wall as the room first shows. Written once onto a
// writing's canvas of its own size, a pixel to a pixel, and drawn as lettering is, at the screen's own pixels at
// every level (core/lettered.ts): its names stay sharp up close. 1024 by 1304, so that stood as near as the armchair
// before it lets him (1 m, through the eyes taller than the screen) it has a texel a pixel (at 768 wide, 0.82: its
// names soft); 131 KB to download, on the GPU 5.1 MB, 6.8 MB with its mip levels, made as the library is built.
import type { LitMaterial, Mesh, Node } from '../engine/api/index.ts';
import { framed, parchment, writing, type Mats } from './rooms';

/** the picture's file and its size as stored (px: its rounded dark border cropped to its edges) */
const FILE = new URL('./pictures/known-lands.webp', import.meta.url).href;
export const KNOWN_LANDS = { w: 1024, h: 1304 };
/** its frame's height on the wall (m); its width follows the picture's own shape */
const HIGH = 1.0;
/** how it's lit: the share of the room's light it takes (its colour), and how much it shows of its own (its glow,
 *  the picture itself): lit alone, the hearth beside it drew it dark and orange, its blues and greens gone */
const LOOK = { lit: 0.15, glow: 0.95 };

/** the chart as hung (tools/lab reads it): its mesh, and whether its picture was on it as it was built */
export const knownLands = { mesh: null as Mesh | null, pictured: false };

/** the picture decoded, once it is (null: not yet, or it failed) */
let decoded: ImageBitmap | null = null;
let decoding: Promise<void> | null = null;

/** The picture decoded, once: awaited before the rooms are built. A failure is said and leaves the chart blank
 *  parchment; it never holds the boot up. */
export function readyKnownLands(): Promise<void> {
  decoding ??= (async () => {
    try {
      decoded = await createImageBitmap(await (await fetch(FILE)).blob());
    } catch (error) {
      console.warn('Known Lands: the chart\'s picture failed to load', error);
    }
  })();
  return decoding;
}

/** The chart hung on wall `wall` (its frame, facing +z), its middle at (`x`, `y`): fitted to the picture's shape,
 *  never stretched. */
export function hangKnownLands(wall: Node, M: Mats, x: number, y: number): void {
  const { w, h } = KNOWN_LANDS;
  const wide = HIGH * w / h;
  const chart = writing(M, w, h, wide, HIGH);
  chart.write((cx) => {
    if (!decoded) {
      parchment(cx, w, h, 71);
      return;
    }
    cx.drawImage(decoded, 0, 0, w, h);
  });
  const material = chart.mesh.material as LitMaterial;
  material.color.setScalar(LOOK.lit);
  material.emissive = 0xffffff;
  material.emissiveMap = material.map;
  material.emissiveIntensity = LOOK.glow;
  knownLands.mesh = chart.mesh;
  knownLands.pictured = decoded !== null;
  framed(wall, M, chart, x, y, wide, HIGH);
}
