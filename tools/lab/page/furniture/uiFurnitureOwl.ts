// The barn owl alone, as its references picture it (`uiStates/furnitureOwlViews.ts`): its aviary placed in the
// Homestead, everything but the bird and its perch hidden, its pose held still, and the bird pictured from the views
// a reference photograph takes (front, three-quarter, side, back, its face close), on a long lens at its eyes' height.
import { stageCamera } from '../../../../src/core/renderer';
import { writeHome } from '../../../../src/game/rooms';
import { furnitureNode } from '../../../../src/furniture/world/furniture';
import { restartAnimation } from '../../../../src/furniture/world/joinery/joinery';
import { Box3, Vec3, boundsOf, type Node } from '../../../../src/engine/api/index.ts';
import type { Lab } from '../lab';
import { pictures, squareCrop, stepPosed } from './uiFurnitureKit';

/** where the aviary stands in the room for its views */
const PLACED = { barnOwl: { x: 1.25, z: 7.25, turn: 0 } };
/** the frames stepped before the views: the owl at rest, 0.2 s into its cycle, before its first move (1.16 s) */
const STILL_FRAMES = 12;
/** the frames drawn after each cut before its picture: the frame reprojects the last one's for a few */
const SETTLE_FRAMES = 8;
/** the lens's field of view (degrees): long, so the bird's proportions read true, as the references' */
const FOV = 14;
/** how much of the frame's height the whole bird fills, and its face in the close view */
const FILLS = { whole: 0.8, face: 0.62 };

/** A view: the camera's turn round the bird from its front (radians, towards its left), and what it frames. */
interface View {
  name: string;
  turn: number;
  framed: 'whole' | 'face';
}

/** the references' views, by their names (`.tmp/r1463/owl-refs/brief.md`) */
const VIEWS: View[] = [
  { name: 'front', turn: 0, framed: 'whole' },
  { name: 'three-quarter', turn: -Math.PI / 4, framed: 'whole' },
  { name: 'side', turn: -Math.PI / 2, framed: 'whole' },
  { name: 'back', turn: Math.PI, framed: 'whole' },
  { name: 'face', turn: 0, framed: 'face' },
];

/** The bird's own node: what its feet hang from (`barnOwl(perch)` in src/furniture/world/joinery/joineryBirds.ts). */
function birdOf(aviary: Node): Node {
  const feet = aviary.getObjectByName('Perched feet');
  if (!feet?.parent) throw new Error('the barn owl\'s feet are gone from its aviary');
  return feet.parent;
}

/** Everything under `root` but `kept` and its ancestors hidden; returns what puts them back. */
function hideAllBut(root: Node, kept: Node): () => void {
  const hidden: Node[] = [];
  for (let node: Node = kept; node !== root && node.parent; node = node.parent) {
    for (const sibling of node.parent.children) {
      if (sibling === node || !sibling.visible) continue;
      sibling.visible = false;
      hidden.push(sibling);
    }
  }
  return () => {
    for (const node of hidden) node.visible = true;
  };
}

/** The camera on `view` of the bird whose bounds are `body` and whose head is `head`. */
function aimAt(view: View, body: Box3, head: Box3): void {
  const box = view.framed === 'whole' ? body : head;
  const look = box.getCenter(new Vec3());
  const size = box.getSize(new Vec3());
  const height = Math.max(size.y, size.x, size.z) / FILLS[view.framed];
  const distance = height / 2 / Math.tan((FOV / 2) * Math.PI / 180);
  const away = new Vec3(Math.sin(view.turn) * distance, 0, Math.cos(view.turn) * distance);
  stageCamera({ pos: look.clone().add(away), look, fov: FOV }, true);
}

/** The owl's five views pictured, its aviary placed alone and held still. */
export async function owlViews(lab: Lab): Promise<void> {
  writeHome(PLACED);
  const aviary = furnitureNode('barnOwl');
  if (!aviary.visible) throw new Error('the barn owl\'s aviary isn\'t placed');
  restartAnimation(aviary);
  await stepPosed(lab, STILL_FRAMES);
  const bird = birdOf(aviary);
  const head = bird.getObjectByName('Bird head');
  if (!head) throw new Error('the barn owl has no head');
  const putBack = hideAllBut(aviary, bird);
  try {
    const crop = squareCrop(1);
    for (const view of VIEWS) {
      aimAt(view, boundsOf(bird, new Box3()), boundsOf(head, new Box3()));
      // (a frame drawn first: the engine shows a camera cut a frame late)
      await lab.step(SETTLE_FRAMES);
      pictures.push(await lab.screenNow(`owl-${view.name}`, [], crop));
    }
  } finally {
    putBack();
    stageCamera(null, true);
  }
}
