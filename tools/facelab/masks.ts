// Face harness: the flat pictures (the parts in their colours, the hair's and the skin's masks, the silhouettes)
// read back as the colours they were drawn in. The engine grades every pixel it draws, a flat unlit colour too (its
// tone curve and grain: it has no way round its grade), so beside each such picture it draws a palette of swatches
// under the same grade (each colour the picture is drawn in, and a ramp of greys), and each pixel is read back by
// it: a part's colour the nearest swatch's, a mask's grey through the ramp, as the light it was drawn with (an edge
// half covered half white). Run in the page by facelab.mjs (studio.ts).
import {
  Color, DoubleSide, Material, Mesh, Node, PerspectiveCamera, UnlitMaterial, World,
} from '../../src/engine/api/index.ts';
import { plane } from '../../src/engine/api/shapes/index.ts';

/** how many greys the ramp has, from black to white (light, not sRGB: what an edge's coverage blends in) */
const RAMP_STEPS = 17;
/** every flat colour is drawn at this share of its light: under the bloom's threshold (0.9 of white's light, the
 *  engine's post.wgsl `fs_bright`), so nothing of a white mask glows past its edge. Its size and the bloom's are the
 *  frame's own: drawn with another bloom, the engine makes its targets again at each draw */
const DRAWN_AT = 0.8;
/** the share of a palette's cell its swatch covers, and how far round a cell's middle it's read (px) */
const SWATCH = 0.8;
const SWATCH_READ = 4;
/** how far before the palette's camera its swatches stand, and its lens (degrees) */
const PALETTE_AT = 1;
const PALETTE_FOV = 40;

/** The palette drawn beside a flat picture: its scene and camera, the colours (sRGB hex) and greys (light, 0-1)
 *  of its swatches, in its grid's order, colours first. */
export interface Palette {
  world: World;
  camera: PerspectiveCamera;
  colours: number[];
  greys: number[];
  columns: number;
  rows: number;
}

/** What a palette's swatches show as drawn: each colour's [r, g, b] (0-255), each grey's mean (0-255). */
export interface PaletteShown {
  colours: number[][];
  greys: number[];
}

/** A palette of `colours` (sRGB hex) and a ramp of greys, a swatch each in a grid filling a camera's view. */
export function makePalette(colours: number[]): Palette {
  const greys = Array.from({ length: RAMP_STEPS }, (_, k) => k / (RAMP_STEPS - 1));
  const count = colours.length + greys.length;
  const columns = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);
  const camera = new PerspectiveCamera(PALETTE_FOV, 1, 0.1, 10);
  camera.updateMatrixWorld();
  const high = 2 * PALETTE_AT * Math.tan(PALETTE_FOV * Math.PI / 360);
  const world = new World();
  world.background = new Color(0x000000);
  const swatch = plane(high / columns * SWATCH, high / rows * SWATCH);
  const fills = [
    ...colours.map(drawnColour),
    ...greys.map((grey) => new Color().setRGB(grey, grey, grey).multiplyScalar(DRAWN_AT)),
  ];
  fills.forEach((fill, k) => {
    const mesh = new Mesh(swatch, new UnlitMaterial({ color: fill, side: DoubleSide }));
    const column = k % columns;
    const row = Math.floor(k / columns);
    mesh.position.set((column + 0.5) / columns * high - high / 2, high / 2 - (row + 0.5) / rows * high, -PALETTE_AT);
    world.add(mesh);
  });
  return { world, camera, colours, greys, columns, rows };
}

/** The palette's swatches as `image` (the palette drawn, rows from the top) shows them. */
export function readPalette(palette: Palette, image: ImageData): PaletteShown {
  const shown = (k: number) => {
    const x = Math.round(((k % palette.columns) + 0.5) / palette.columns * image.width);
    const y = Math.round((Math.floor(k / palette.columns) + 0.5) / palette.rows * image.height);
    return meanAround(image, x, y);
  };
  const colours = palette.colours.map((_, k) => shown(k));
  const greys = palette.greys.map((_, k) => {
    const [r, g, b] = shown(palette.colours.length + k);
    return (r + g + b) / 3;
  });
  return { colours, greys };
}

/** The mean colour of `image`'s pixels within `SWATCH_READ` of (`x`, `y`) ([r, g, b], 0-255). */
function meanAround(image: ImageData, x: number, y: number): number[] {
  const sum = [0, 0, 0];
  let count = 0;
  for (let dy = -SWATCH_READ; dy <= SWATCH_READ; dy++) {
    for (let dx = -SWATCH_READ; dx <= SWATCH_READ; dx++) {
      const at = ((y + dy) * image.width + (x + dx)) * 4;
      for (let channel = 0; channel < 3; channel++) sum[channel] += image.data[at + channel];
      count++;
    }
  }
  return sum.map((total) => total / count);
}

/** `image` (drawn in the palette's colours alone) with each pixel the colour it was drawn in: the nearest of the
 *  colours as shown, written as given (sRGB hex). */
export function asFlatColours(image: ImageData, palette: Palette, shown: PaletteShown): ImageData {
  const given = palette.colours.map((hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]);
  const out = new ImageData(image.width, image.height);
  const { data } = image;
  for (let at = 0; at < data.length; at += 4) {
    let nearest = 0;
    let least = Infinity;
    shown.colours.forEach(([r, g, b], k) => {
      const off = (data[at] - r) ** 2 + (data[at + 1] - g) ** 2 + (data[at + 2] - b) ** 2;
      if (off < least) {
        least = off;
        nearest = k;
      }
    });
    out.data.set(given[nearest], at);
    out.data[at + 3] = 255;
  }
  return out;
}

/** a light (0-1) as sRGB encodes it (0-1) */
const linearToSrgb = (light: number): number =>
  light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055;

/** `image` (drawn in greys, white over black) as the light each pixel was drawn with, a grey byte (0 black, 255
 *  white, sRGB-encoded): its mean read back through the ramp as shown, between its two nearest greys. */
export function asGreys(image: ImageData, palette: Palette, shown: PaletteShown): ImageData {
  const out = new ImageData(image.width, image.height);
  const { data } = image;
  const levels = shown.greys;
  const last = levels.length - 1;
  for (let at = 0; at < data.length; at += 4) {
    const mean = (data[at] + data[at + 1] + data[at + 2]) / 3;
    let light: number;
    if (mean <= levels[0]) light = 0;
    else if (mean >= levels[last]) light = 1;
    else {
      let step = 0;
      while (step < last - 1 && mean > levels[step + 1]) step++;
      const span = Math.max(1e-6, levels[step + 1] - levels[step]);
      const within = (mean - levels[step]) / span;
      light = palette.greys[step] + within * (palette.greys[step + 1] - palette.greys[step]);
    }
    // (written sRGB-encoded, as three's canvas held a flat picture: the comparison's thresholds were set on that, and
    // read as light a hair card's map-tinted grey, 0.2 of white's light, was a byte of 51 where three's was 124, under
    // the hair mask's 110: the hair's outline found a tenth of it)
    const grey = Math.round(linearToSrgb(light) * 255);
    out.data[at] = grey;
    out.data[at + 1] = grey;
    out.data[at + 2] = grey;
    out.data[at + 3] = 255;
  }
  return out;
}

/** A mesh's look while a picture is drawn: hidden, a material of the picture's (the clay), or a flat colour (cut out
 *  by its own map's alpha, a hair card's, when `cut`). */
export type Dress = { hide: true } | { material: Material } | { colour: number; cut?: boolean };

/** What a dressing changed: each mesh with what it wore and whether it was shown. */
export type Worn = [Mesh, Mesh['material'], boolean][];

/** `hex` (sRGB) as a flat picture draws it (`DRAWN_AT` of its light): its meshes' colours and its backdrop. */
export const drawnColour = (hex: number): Color => new Color(hex).multiplyScalar(DRAWN_AT);

/** A flat, unlit `colour` on both sides, cut out as `cutFrom` (a hair card's material) is. Its map tints it as
 *  three's MeshBasicMaterial's did (the strands' greys). */
function flat(colour: number, cutFrom: Mesh['material'] | null): UnlitMaterial {
  const material = new UnlitMaterial({ color: drawnColour(colour), side: DoubleSide });
  const cut = cutFrom as { map?: UnlitMaterial['map']; alphaTest?: number } | null;
  if (cut?.map && cut.alphaTest) {
    material.map = cut.map;
    material.alphaTest = cut.alphaTest;
  }
  return material;
}

/** Every shown mesh under `root` dressed as `dressOf` says (none: left as it is); what to undo it by. Materials of
 *  one colour are shared. */
export function dressMeshes(root: Node, dressOf: (mesh: Mesh) => Dress | null): Worn {
  const worn: Worn = [];
  const plain = new Map<number, UnlitMaterial>();
  const meshes: Mesh[] = [];
  root.traverseVisible((node) => {
    if ((node as Mesh).isMesh) meshes.push(node as Mesh);
  });
  for (const mesh of meshes) {
    const dress = dressOf(mesh);
    if (!dress) continue;
    worn.push([mesh, mesh.material, mesh.visible]);
    if ('hide' in dress) {
      mesh.visible = false;
      continue;
    }
    if ('material' in dress) {
      mesh.material = dress.material;
      continue;
    }
    if (dress.cut) {
      mesh.material = flat(dress.colour, Array.isArray(mesh.material) ? mesh.material[0] : mesh.material);
      continue;
    }
    if (!plain.has(dress.colour)) plain.set(dress.colour, flat(dress.colour, null));
    mesh.material = plain.get(dress.colour)!;
  }
  return worn;
}

/** The meshes `worn` back in what they wore, shown as they were. */
export function undress(worn: Worn): void {
  for (const [mesh, material, shown] of worn) {
    mesh.material = material;
    mesh.visible = shown;
  }
}
