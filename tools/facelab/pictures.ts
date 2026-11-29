// Face harness: the pictures facelab.mjs takes of the head in the studio (studio.ts), each as a PNG: the studio's
// render as the game grades it (ours.png, the views, the clay), the flat pictures read back as the colours they were
// drawn in (masks.ts: the parts, the hair's and the skin's masks, the silhouettes) and the face's depth (depth.ts),
// and the model's own points where the picture shows them. The node side calls these by name in the page.
import { Color, LitMaterial, Mesh, Node, PerspectiveCamera } from '../../src/engine/api/index.ts';
import { G } from '../../src/state';
import { EYE, FACES, headSDF, type FaceShape } from '../../src/entities/models/face';
import { toGroup } from '../../src/entities/models/head';
import { frontPoints } from './landmarks';
import { depthPicture } from './depth';
import {
  asFlatColours, asGreys, dressMeshes, drawnColour, makePalette, readPalette, undress, type Dress, type Worn,
} from './masks';
import {
  aimStudio, BACKDROP, backdrop, drawStudio, heroMeshes, pngOf, studioCamera, studioNow,
} from './studio';

export { setClayLight, setUpStudio, setView } from './studio';

/** What the head can be dressed in for a picture: the clay (lit), or a flat picture's colours. */
export type Wear = 'clay' | 'silhouette' | 'silhouetteHair' | 'parts' | 'hair' | 'face';

/** the parts' colours (ours-parts.png): face red, hair blue, the neck green, ears yellow, eyes cyan, the rest grey
 *  (a beard too) */
const PART = { face: 0xff0000, hair: 0x0000ff, neck: 0x00ff00, ears: 0xffff00, eyes: 0x00ffff, rest: 0x808080 };
const WHITE = 0xffffff;
const BLACK = 0x000000;
/** the clay's colour and roughness */
const CLAY = { color: 0xb4aca4, roughness: 0.7 };
/** how far either side of the head's middle the depth picture's range reaches (m) */
const DEPTH_REACH = 0.25;

/** What's worn now, and what sets the backdrop back. */
let worn: { kind: Wear; meshes: Worn; backdropBack: (() => void) | null } | null = null;

/** Whether a mesh is hair: the cards, or a cropped head's stubble. */
const isHair = (mesh: Mesh) => mesh.name === 'hair' || mesh.name === 'crop';

/** A mesh's first material. */
const materialOf = (mesh: Mesh) => (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as LitMaterial;

/** How each mesh of the head shows in the parts picture: the neck's by its joint, the ears by their painted
 *  vertices and no map, the eyes by their map. */
function partsDress(): (mesh: Mesh) => Dress {
  const joints = G.player.model.joints!;
  const neck = new Set((joints.neck as Node).children.filter((node) => (node as Mesh).isMesh));
  const head = studioNow().head;
  // (a beard's cards are mapped too: taken for eyes, the ranger's beard was cyan, the eyes' colour)
  const others = new Set(['face', 'hair', 'beard']);
  const inHead = head.children.filter((node) => (node as Mesh).isMesh && !others.has(node.name));
  const ears = new Set(inHead.filter((node) => {
    const mesh = node as Mesh;
    return mesh.geometry.attributes.color && !materialOf(mesh).map;
  }));
  const eyes = new Set(inHead.filter((node) => materialOf(node as Mesh).map));
  return (mesh) => {
    if (mesh.name === 'face') return { colour: PART.face };
    if (mesh.name === 'hair') return { colour: PART.hair, cut: true };
    if (mesh.name === 'beard') return { colour: PART.rest, cut: true };
    if (neck.has(mesh)) return { colour: PART.neck };
    if (ears.has(mesh)) return { colour: PART.ears };
    if (eyes.has(mesh)) return { colour: PART.eyes };
    return { colour: PART.rest };
  };
}

/** Each wear: how a mesh is dressed, the backdrop behind it (none: the studio's), and the colours its flat picture
 *  is drawn in (none: greys alone, read back as greys). */
function wearOf(kind: Wear): { dress: (mesh: Mesh) => Dress; backdrop: Color | null; colours: number[] | null } {
  switch (kind) {
    case 'clay': {
      const clay = new LitMaterial(CLAY);
      return { dress: (mesh) => (isHair(mesh) ? { hide: true } : { material: clay }), backdrop: null, colours: null };
    }
    case 'silhouette':
      return {
        dress: (mesh) => (isHair(mesh) ? { hide: true } : { colour: WHITE }),
        backdrop: new Color(BLACK),
        colours: null,
      };
    case 'silhouetteHair':
      return {
        dress: (mesh) => {
          if (mesh.name === 'hair') return { colour: WHITE, cut: true };
          return isHair(mesh) ? { hide: true } : { colour: WHITE };
        },
        backdrop: new Color(BLACK),
        colours: null,
      };
    case 'parts':
      return { dress: partsDress(), backdrop: drawnColour(BACKDROP), colours: [...Object.values(PART), BACKDROP] };
    case 'hair':
      return {
        dress: (mesh) => (mesh.name === 'hair' ? { colour: WHITE, cut: true } : { colour: BLACK }),
        backdrop: new Color(BLACK),
        colours: null,
      };
    case 'face':
      return {
        dress: (mesh) => {
          if (isHair(mesh)) return { hide: true };
          return { colour: mesh.name === 'face' ? WHITE : BLACK };
        },
        backdrop: new Color(BLACK),
        colours: null,
      };
  }
}

/** The scene dressed as `kind` says (what was worn before taken off first). */
export function wear(kind: Wear): void {
  takeOff();
  const how = wearOf(kind);
  const meshes = dressMeshes(G.scene, how.dress);
  worn = { kind, meshes, backdropBack: how.backdrop ? backdrop(how.backdrop) : null };
}

/** The scene as it was before anything was worn. */
export function takeOff(): void {
  if (!worn) return;
  undress(worn.meshes);
  worn.backdropBack?.();
  worn = null;
}

/** The studio's render as the game grades it (bloom and all), as it's dressed now: a PNG. */
export async function litPicture(): Promise<string> {
  const { picture } = await drawStudio(false);
  return pngOf(picture);
}

/** A flat picture of what's worn now, each pixel read back as the colour it was drawn in (the parts) or the light
 *  of its grey (the masks, white over black): a PNG. */
export async function flatPicture(): Promise<string> {
  if (!worn || worn.kind === 'clay') throw new Error('facelab: a flat picture needs a flat wear');
  const colours = wearOf(worn.kind).colours;
  const palette = makePalette(colours ?? []);
  const drawn = await drawStudio(true, palette);
  const shown = readPalette(palette, drawn.palette!);
  const image = colours ? asFlatColours(drawn.picture, palette, shown) : asGreys(drawn.picture, palette, shown);
  return pngOf(image);
}

/** The face's depth (white near) over `DEPTH_REACH` either side of the head's middle, from the studio's camera as
 *  it's aimed now: a PNG (depth.ts). */
export function facesDepth(): string {
  const frame = aimStudio();
  const aimed = studioCamera();
  const near = frame.distance - DEPTH_REACH;
  const camera = new PerspectiveCamera(aimed.fov, aimed.aspect, near, frame.distance + DEPTH_REACH);
  camera.position.copy(aimed.position);
  camera.quaternion.copy(aimed.quaternion);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const canvas = G.renderer.domElement;
  return pngOf(depthPicture(heroMeshes('face'), camera, canvas.width, canvas.height));
}

/** `(x, y, z)` in the head's own mm as the picture shows it: px from its top left. */
function onPicture(x: number, y: number, z: number): [number, number] {
  const { head } = studioNow();
  const canvas = G.renderer.domElement;
  const at = head.localToWorld(toGroup(x, y, z)).project(studioCamera());
  return [(at.x + 1) / 2 * canvas.clientWidth, (1 - at.y) / 2 * canvas.clientHeight];
}

/** The face's front's depth at (`x`, `y`) of the head's mm: marched in from in front along its distance field. */
function frontZ(shape: FaceShape, x: number, y: number): number {
  let z = 200;
  for (let step = 0; step < 400; step++) {
    const distance = headSDF(x, y, z, shape);
    if (distance < 0.05) break;
    z -= Math.max(0.2, distance * 0.9);
  }
  return z;
}

/** The chin's visible bottom: down the middle until the front turns back under the jaw (mm). */
function chinBottom(shape: FaceShape): [number, number] {
  let most = -1e9;
  for (let y = 30; y >= 0; y -= 0.5) most = Math.max(most, frontZ(shape, 0, y));
  let bottom = 0;
  let depth = most;
  for (let y = 20; y >= -40; y -= 0.5) {
    const z = frontZ(shape, 0, y);
    if (z < most - 15) break;
    bottom = y;
    depth = z;
  }
  return [bottom, depth];
}

/**
 * Where the model's own features are on the front picture (points.json): what a landmark detector misreads on it
 * (the chin under a beard), the pupils, and the anthropometric landmarks (landmarks.ts), his left side and its
 * mirror on his right.
 */
export function facePoints(): { chin: number[]; pupilR: number[]; pupilL: number[]; lm: Record<string, number[]> } {
  const shape = FACES[G.profile.classId as keyof typeof FACES];
  const [chinY, chinZ] = chinBottom(shape);
  const landmarks: Record<string, number[]> = {};
  for (const [name, [x, y, z]] of Object.entries(frontPoints(shape))) {
    if (x > 0.5) {
      landmarks[`${name}_l`] = onPicture(x, y, z);
      landmarks[`${name}_r`] = onPicture(-x, y, z);
    } else landmarks[name] = onPicture(x, y, z);
  }
  return {
    chin: onPicture(0, chinY, chinZ),
    pupilR: onPicture(-EYE.x, EYE.y, EYE.z + EYE.r),
    pupilL: onPicture(EYE.x, EYE.y, EYE.z + EYE.r),
    lm: landmarks,
  };
}

/** A turnaround view's points (turn-points.json): pixels per mm in the head's middle plane, the near eye, the ear
 *  canal, the nasion. */
export function turnPoints(): { mm: number; eye: number[]; ear: number[]; nasion: number[] } {
  const top = onPicture(0, 62, 40);
  const bottom = onPicture(0, 162, 40);
  return {
    mm: Math.hypot(top[0] - bottom[0], top[1] - bottom[1]) / 100,
    eye: onPicture(EYE.x, EYE.y, EYE.z + EYE.r),
    ear: onPicture(75, 97, 0),
    nasion: onPicture(0, 124, 90),
  };
}
