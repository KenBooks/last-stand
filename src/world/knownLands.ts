// The library's framed chart of the Known Lands (world/houses/library.ts hangs it between the hearth and the case by
// the front): Kenneth's own painting of the lands, the Crypt, the Thornwood and Wardenhollow between them, shipped as
// it is (world/pictures/known-lands.webp: an exception to "everything is procedural" the owner made, as for the skill
// icons, world/pictures/AGENTS.md). Its bytes are fetched as this module loads and decoded beside the boot, which
// never waits for them (the boot's rooms step awaited the decode once); written onto the chart as they come (blank
// parchment till then, which a boot of seconds never shows), and the decoded bitmap closed once written. Written
// onto a writing's canvas of its own size, a pixel to a pixel, and drawn as lettering is, at the screen's own pixels
// at every level (core/lettered.ts): its names stay sharp up close. 1024 by 1304, so that stood as near as the
// armchair before it lets him (1 m, through the eyes taller than the screen) it has a texel a pixel (at 768 wide,
// 0.82: its names soft); 131 KB to download, 5.1 MB on the GPU (6.8 MB with its mip levels) only while the library
// is shown: let go as it's left (and after the warm-up's draw), handed over again as it's next drawn.
import type { LitMaterial, Mesh, Node } from '../engine/api/index.ts';
import { on } from '../events';
import { framed, parchment, writing, type Mats, type Writing } from './rooms';

/** the picture's file and its size as stored (px: its rounded dark border cropped to its edges) */
const FILE = new URL('./pictures/known-lands.webp', import.meta.url).href;
export const KNOWN_LANDS = { w: 1024, h: 1304 };
/** its frame's height on the wall (m); its width follows the picture's own shape */
const HIGH = 1.0;
/** how it's lit: the share of the room's light it takes (its colour), and how much it shows of its own (its glow,
 *  the picture itself): lit alone, the hearth beside it drew it dark and orange, its blues and greens gone */
const LOOK = { lit: 0.15, glow: 0.95 };

/** the chart as hung (tools/lab reads it): its mesh, whether its picture is on it, and whether the library was
 *  ever shown with the chart still blank (its picture popped in) */
export const knownLands = { mesh: null as Mesh | null, pictured: false, shownBare: false };

/** the picture decoded, once it is and till it's written (null: not yet, written, or it failed) */
let decoded: ImageBitmap | null = null;
/** the chart hung, to write the picture onto as it comes */
let chart: Writing | null = null;

/** `decoded` written onto the chart, where both are here, and the bitmap let go (the canvas keeps its pixels). */
function writePicture(): void {
  if (!chart || !decoded) return;
  const picture = decoded;
  const { w, h } = KNOWN_LANDS;
  chart.write((cx) => cx.drawImage(picture, 0, 0, w, h));
  picture.close();
  decoded = null;
  knownLands.pictured = true;
}

// (fetched and decoded as the module loads, beside the boot: a failure is said and leaves the chart blank parchment)
void (async () => {
  try {
    decoded = await createImageBitmap(await (await fetch(FILE)).blob());
    writePicture();
  } catch (error) {
    console.warn('Known Lands: the chart\'s picture failed to load', error);
  }
})();

/** The chart hung on wall `wall` (its frame, facing +z), its middle at (`x`, `y`): fitted to the picture's shape,
 *  never stretched. */
export function hangKnownLands(wall: Node, M: Mats, x: number, y: number): void {
  const { w, h } = KNOWN_LANDS;
  const wide = HIGH * w / h;
  chart = writing(M, w, h, wide, HIGH);
  chart.write((cx) => parchment(cx, w, h, 71));
  const material = chart.mesh.material as LitMaterial;
  material.color.setScalar(LOOK.lit);
  material.emissive = 0xffffff;
  material.emissiveMap = material.map;
  material.emissiveIntensity = LOOK.glow;
  knownLands.mesh = chart.mesh;
  framed(wall, M, chart, x, y, wide, HIGH);
  writePicture();
}

/** The chart's map let go of on the GPU (the library left, or its warm-up drawn): the engine hands it over again as
 *  it's next drawn. */
export function letChartGo(): void {
  const map = (knownLands.mesh?.material as LitMaterial | undefined)?.map;
  if (!map) return;
  map.dispose();
  // (a material asks for its map again only as the map's version moves: let go alone, the chart came back blank)
  map.needsUpdate = true;
}

on('roomShown', (room) => {
  if (room === 'library' && !knownLands.pictured) knownLands.shownBare = true;
  if (room !== 'library') letChartGo();
});
