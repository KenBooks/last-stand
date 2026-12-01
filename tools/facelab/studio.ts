// Face harness: the studio the hero's head is pictured in (no biome, a grey backdrop, a soft key light from the front
// and above, a broad fill, the camera square to the face in the head's own frame), drawn by the engine from a camera
// of its own and read back off its canvas in the task that drew it. Drawn apart in the frame's own task, before the
// frame (`sceneApart` in core/renderer.ts: with the frame's grade, no labels, outline or panels over it), and again
// each frame until no draw is left out for a pipeline still compiling. Three's renderer drew it before through
// `G.scene.onBeforeRender` and the canvas was screenshot; both went with three (#973). Run in the page by facelab.mjs.
import {
  Color, DirectionalLight, HemisphereLight, Light, Mesh, Node, PerspectiveCamera, Vec3,
} from '../../src/engine/api/index.ts';
import { G } from '../../src/state';
import { drawRust } from '../../src/engine';
import { PIPELINES } from '../../src/engine/pipelinesAside';
import { TUNE, type Grade } from '../../src/engine/globals';
import { BIOME_IDS } from '../../src/data/biomes';
import { sceneApart } from '../../src/core/renderer';
import { setWholeView, wholeView } from '../../src/core/wholeView';
import { particles } from '../../src/fx/particles';
import { toGroup } from '../../src/entities/models/head';
import { webGpuPixels } from '../lab/page/pixels';
import type { Palette } from './masks';

/** How the studio is lit and shot (facelab.mjs's options): the lens (degrees), the key light's way (degrees round
 *  from the front, + from the picture's right, and up), the fill against it, and both scaled together. */
export interface StudioOptions {
  fov: number;
  keyAz: number;
  keyEl: number;
  fill: number;
  exposure: number;
}

/** A view of the head (radians): round it towards his left, and up. */
export interface Orbit {
  az: number;
  el: number;
}

/** The studio as set up: what it's lit by, the head it frames and the camera it's shot from. */
interface Studio {
  options: StudioOptions;
  head: Node;
  hemi: HemisphereLight;
  key: DirectionalLight;
  camera: PerspectiveCamera;
  orbit: Orbit;
  /** the clay views' light, turned with the camera to this (radians), or the studio's own */
  clayAz: number | null;
  /** behind the head */
  backdrop: Color;
}

/** The head's own frame where the camera looks: its middle, its front and up, and how far off it frames the head. */
export interface HeadFrame {
  centre: Vec3;
  forward: Vec3;
  up: Vec3;
  distance: number;
}

/** the backdrop behind the head */
export const BACKDROP = 0x8b8d90;
/** how far the key light stands from the head (m) */
const KEY_DISTANCE = 7;
/** how long the browser is given to compile what a picture draws (ms) */
const COMPILE_MS = 30000;
/** frames drawn with nothing left out before one is read: the first after a camera cut isn't the steady one */
const STEADY_FRAMES = 2;

let studio: Studio | null = null;

/** The studio, which `setUpStudio` must have set up. */
export function studioNow(): Studio {
  if (!studio) throw new Error('facelab: the studio is not set up');
  return studio;
}

/** The hero's head: the node under his head joint that holds his face. */
function headOf(): Node {
  const joint = G.player.model.joints!.head as Node;
  const head = joint.children.find((child) => child.children.some((part) => part.name === 'face'));
  if (!head) throw new Error("facelab: no face under the hero's head joint");
  return head;
}

/** The training dummies sent far ahead and kept there (the head turns to the nearest foe), the hero facing +z. */
function dummiesAway(): void {
  const player = G.player;
  player.facing = 0;
  setInterval(() => {
    for (const enemy of G.enemies) enemy.pos.set(player.pos.x, 0, player.pos.z + 60);
  }, 16);
}

/** The scene made a studio: every place hidden (the biomes and the village, the lobby on this branch: left shown, its
 *  houses and fountain stood behind the head and every flat picture was white), the game's particles held out (the
 *  engine draws their pools with any camera: the lobby's motes were dots before the face), and the engine's point
 *  lights out: the village's lamps are lit from their list whether it's shown or not. */
function emptyTheScene(): void {
  const places = new Set<string>([...BIOME_IDS, 'village']);
  for (const child of G.scene.children) {
    if (places.has(child.name)) child.visible = false;
  }
  TUNE.points = 0;
  for (const pool of [particles.glow, particles.smoke]) pool.points.visible = false;
}

/** The studio set up in the lobby: the scene emptied, its two lights found, the camera made. */
export function setUpStudio(options: StudioOptions): void {
  dummiesAway();
  emptyTheScene();
  const hemi = G.scene.children.find((child) => (child as HemisphereLight).isHemisphereLight);
  const key = G.scene.children.find((child) => (child as DirectionalLight).isDirectionalLight);
  if (!hemi || !key) throw new Error("facelab: the scene's sky light or sun is missing");
  const camera = new PerspectiveCamera(options.fov, 1, 0.1, 50);
  studio = {
    options,
    head: headOf(),
    hemi: hemi as HemisphereLight,
    key: key as DirectionalLight,
    camera,
    orbit: { az: 0, el: 0 },
    clayAz: null,
    backdrop: new Color(BACKDROP),
  };
  aimStudio();
}

/** The head's frame as it stands now (the idle's tilt doesn't count: it's the head's own). */
export function headFrame(): HeadFrame {
  const { head, options } = studioNow();
  const centre = head.localToWorld(toGroup(0, 112, 40));
  const forward = new Vec3(0, 0, 1).transformDirection(head.matrixWorld);
  const up = new Vec3(0, 1, 0).transformDirection(head.matrixWorld);
  const extent = head.localToWorld(toGroup(0, 300, 0)).distanceTo(head.localToWorld(toGroup(0, -40, 0)));
  const distance = extent / 2 / Math.tan((options.fov * Math.PI / 180) / 2);
  return { centre, forward, up, distance };
}

/** `from` moved `distance` along the way `az` round (towards `side`) and `el` up from `forward`. */
function round(from: Vec3, frame: HeadFrame, side: Vec3, az: number, el: number, distance: number): Vec3 {
  return from.clone()
    .addScaledVector(frame.forward, distance * Math.cos(el) * Math.cos(az))
    .addScaledVector(side, distance * Math.cos(el) * Math.sin(az))
    .addScaledVector(frame.up, distance * Math.sin(el));
}

/** The studio's two lights set as the picture asks, every other light put out (the biome's and the hero's own point
 *  lights flicker, and a run would differ from the last by its moment; put out, not removed, so nothing compiles). */
function lightStudio(frame: HeadFrame): void {
  const { hemi, key, options, clayAz } = studioNow();
  hemi.color.set(0xffffff);
  hemi.groundColor.set(0x6a6a6a);
  hemi.intensity = options.fill * options.exposure;
  G.scene.traverse((node) => {
    if ((node as Light).isLight && node !== hemi && node !== key) (node as Light).intensity = 0;
  });
  key.color.set(0xfff4ea);
  key.intensity = 2.6 * options.exposure;
  key.target.position.copy(frame.centre);
  key.target.updateMatrixWorld();
  // (the picture's right is the hero's left: -right)
  const right = new Vec3().crossVectors(frame.forward, frame.up);
  const az = options.keyAz * Math.PI / 180;
  const el = options.keyEl * Math.PI / 180;
  key.position.copy(round(frame.centre, frame, right.negate(), az, el, KEY_DISTANCE));
  // (the clay views: a light from high to one side and little fill, so the shape's forms throw shadows; it turns
  // with the camera, so every view is lit alike)
  if (clayAz !== null) {
    const side = new Vec3().crossVectors(frame.up, frame.forward);
    key.position.copy(round(frame.centre, frame, side, clayAz - 0.8, 0.75, KEY_DISTANCE));
    key.intensity = 3.2;
    hemi.intensity = 0.55;
  }
}

/** The camera square to the face, or orbiting round the head for the other views. */
function placeCamera(frame: HeadFrame): void {
  const { camera, orbit, options } = studioNow();
  const side = new Vec3().crossVectors(frame.up, frame.forward);
  camera.position.copy(round(frame.centre, frame, side, orbit.az, orbit.el, frame.distance));
  camera.up.copy(frame.up);
  camera.lookAt(frame.centre);
  camera.fov = options.fov;
  camera.near = 0.1;
  camera.far = 50;
  camera.aspect = 1;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** The lights and the camera set for the head as it stands now; its frame. */
export function aimStudio(): HeadFrame {
  const frame = headFrame();
  showBackdrop();
  lightStudio(frame);
  placeCamera(frame);
  return frame;
}

/** The view the next pictures are taken from (degrees round towards his left, and up). */
export function setView(az: number, el: number): void {
  studioNow().orbit = { az: az * Math.PI / 180, el: el * Math.PI / 180 };
}

/** The next pictures lit as the clay views are, the light turned `az` degrees with the camera; none: the studio's. */
export function setClayLight(az: number | null): void {
  studioNow().clayAz = az === null ? null : az * Math.PI / 180;
}

/** The grade a picture is drawn with: the frame's (its eye's adaptation held by `?adapt=0`), none of what's laid over
 *  the player's own view (his arms, a blow's red, low health, photo mode, HDR), the sun's shadow drawn anew; a flat
 *  picture without the vignette too, so a colour is shown alike across it. */
function gradeOf(frame: Grade, flat: boolean): Grade {
  return {
    ...frame,
    arms: null,
    hurt: 0,
    low: 0,
    look: frame.look && { ...frame.look, on: false },
    edges: frame.edges && { ...frame.edges, reach: 0 },
    hdr: null,
    shadowHeld: false,
    vignette: flat ? 0 : frame.vignette,
  };
}

/** The engine's canvas as just drawn, opaque, rows from the top. */
function canvasPixels(): ImageData {
  const canvas = G.renderer.domElement;
  const image = webGpuPixels({ left: 0, top: 0, width: canvas.width, height: canvas.height });
  for (let at = 3; at < image.data.length; at += 4) image.data[at] = 255;
  return image;
}

/** A picture as the studio draws it, and its palette's beside it where it has one. */
export interface Drawn {
  picture: ImageData;
  palette: ImageData | null;
}

/** The studio's scene drawn and read back, and `palette` after it under the same grade (a flat picture's). */
function drawBoth(width: number, height: number, grade: Grade, palette: Palette | null): Drawn {
  const { camera } = studioNow();
  const whole = wholeView();
  setWholeView(true);
  try {
    drawRust(G.scene, camera, G.time, width, height, G.renderer, grade);
    const picture = canvasPixels();
    if (!palette) return { picture, palette: null };
    drawRust(palette.world, palette.camera, G.time, width, height, G.renderer, grade);
    return { picture, palette: canvasPixels() };
  } finally {
    setWholeView(whole);
  }
}

/**
 * The studio drawn as it's set now (and `palette` beside it, under the same grade): in the frame's own task before
 * the frame, frame after frame until `STEADY_FRAMES` in a row leave no draw out for a pipeline still compiling.
 * `flat`: drawn for a flat picture (no vignette).
 */
export function drawStudio(flat: boolean, palette: Palette | null = null): Promise<Drawn> {
  return new Promise((resolve, reject) => {
    const began = performance.now();
    let steady = 0;
    const take = (width: number, height: number, frame: Grade) => {
      try {
        aimStudio();
        const unready = PIPELINES.unready;
        const drawn = drawBoth(width, height, gradeOf(frame, flat), palette);
        const leftOut = PIPELINES.unready - unready;
        steady = leftOut === 0 ? steady + 1 : 0;
        if (steady >= STEADY_FRAMES) {
          resolve(drawn);
          return;
        }
        if (performance.now() - began > COMPILE_MS) {
          const why = `${leftOut} draws still left out after ${COMPILE_MS} ms, their pipelines compiling`;
          reject(new Error(`facelab: ${why}`));
          return;
        }
        sceneApart.take = take;
      } catch (error) {
        reject(error);
      }
    };
    if (sceneApart.take) reject(new Error('facelab: another picture is being drawn apart (the guide\'s?)'));
    else sceneApart.take = take;
  });
}

/** `image` as a PNG, base64. */
export function pngOf(image: ImageData): string {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png').split(',')[1];
}

/** The studio's camera as the last picture was aimed. */
export const studioCamera = (): PerspectiveCamera => studioNow().camera;

/** The hero's meshes named `name`, shown or not. */
export function heroMeshes(name: string): Mesh[] {
  const meshes: Mesh[] = [];
  G.player.model.root.traverse((node) => {
    if ((node as Mesh).isMesh && node.name === name) meshes.push(node as Mesh);
  });
  return meshes;
}

/** The backdrop behind the head and no fog, set again for each draw: the game sets the scene's background and fog
 *  each frame (the village's daylight, `setColours` in world/arena.ts, into the colour it finds there), and set once
 *  the masks' black backdrop was drawn the sky's pale grey. */
function showBackdrop(): void {
  G.scene.background = studioNow().backdrop.clone();
  G.scene.fog = null;
}

/** The backdrop the next pictures are drawn against: what to set it back by. */
export function backdrop(colour: Color): () => void {
  const set = studioNow();
  const was = set.backdrop;
  set.backdrop = colour;
  return () => {
    set.backdrop = was;
  };
}
