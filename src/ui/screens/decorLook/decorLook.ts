// Inspect the actual piece on Odo's stand. Only Talk to Odo sends the hero to the counter.
import { sfx } from '../../../core/audio';
import { isDown } from '../../../core/input';
import { stageCamera } from '../../../core/renderer';
import { DECOR, SHOP_SPOTS, type DecorId } from '../../../data/decor';
import type { VillageObject } from '../../../data/village';
import { boundsOf, Vec3, type Node } from '../../../engine/api/index.ts';
import { askAbout } from '../../../game/decorShop';
import { closedFrom, goUse, villageObject } from '../../../game/village';
import { villageUse } from '../../../game/villageUses';
import { G } from '../../../state';
import { clamp, smooth } from '../../../util';
import { shopDecor } from '../../../world/shopDecor';
import { CameraAxis } from '../../cameraAxis';
import { dialog } from '../../dialogs';
import { reducedMotion } from '../../kit/motion';
import { openPanels } from '../../menus';
import { screen } from '../../screenKit';
import { showVillageCard } from '../../villageCard';
import { priceTag } from '../decor/decor';
import { bindInspection } from './decorLookInput';
import { cardSpace, drawDecorLook } from './decorLookSheet';

const $ = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;
const RETURN_TIME = 0.5;

interface Inspection {
  from: VillageObject; spot: number; id: DecorId; piece: Node;
  centre: Vec3; size: Vec3; original: number; unbind: () => void;
  logZoom: CameraAxis; zooming: boolean; arrival?: { pos: Vec3; fov: number };
  visible: boolean; idle: boolean;
}
let looking: Inspection | null = null;
const returning = new Map<Node, { original: number; size: Vec3; offset: number; elapsed: number }>();

/** Aim down into open boxes and across taller pieces. Keep clear of the camera's 30 cm near plane even
 *  for jewellery by narrowing the lens, then turn toward the card to centre the piece in the space left. */
function frame(view: Inspection, cut = false): void {
  const { piece, centre, size } = view;
  const zoom = Math.exp(view.logZoom.value);
  const breadth = Math.max(size.x, size.z);
  const span = Math.max(breadth, size.y);
  const distance = 0.5 + span;
  const { side, foot } = cardSpace();
  const aspect = innerWidth / innerHeight;
  const half = span / (0.86 * zoom * Math.min(aspect * (1 - side), 1 - foot));
  const back = new Vec3(0.32, size.y < breadth ? 0.85 : 0.42, 1).transformDirection(piece.parent!.matrixWorld);
  const pos = centre.clone().addScaledVector(back, distance);
  const right = new Vec3(back.z, 0, -back.x).normalize();
  const up = new Vec3().crossVectors(back, right);
  const look = centre.clone().addScaledVector(right, half * aspect * side).addScaledVector(up, -half * foot);
  const fov = 360 / Math.PI * Math.atan(half / distance);
  view.arrival = cut || reducedMotion() ? undefined : { pos, fov };
  stageCamera({ pos, look, fov, ease: 0.8, leave: 0.65 }, !view.arrival);
}

function zoomBy(factor: number): void {
  if (!looking) return;
  const lens = looking.logZoom;
  lens.goal = clamp(lens.goal + Math.log(factor), Math.log(0.65), Math.log(1.6));
  looking.zooming = true;
}

/** Accumulate input during the opening flight. Then ease the scale and the off-centre aim together. */
function stepZoom(view: Inspection): void {
  if (!view.zooming) return;
  const { arrival } = view;
  if (arrival && !reducedMotion() && (G.camera.position.distanceToSquared(arrival.pos) > 1e-10
    || Math.abs(G.camera.fov - arrival.fov) > 0.001)) return;
  view.zooming = view.logZoom.step(reducedMotion() ? 1 : G.dt, 22);
  frame(view, true);
}

function orient(piece: Node, angle: number): void {
  piece.rotation.y = angle;
  piece.updateMatrixWorld(true);
}

function turnBy(radians: number): void {
  if (!looking) return;
  const { piece } = looking;
  orient(piece, piece.rotation.y + radians);
}

/** The stand keeps turning after the card closes. A sale or restock can remove its piece mid-turn. */
function stepReturns(): void {
  for (const [piece, turn] of returning) {
    turn.elapsed += G.dt;
    const t = reducedMotion() ? 1 : Math.min(1, turn.elapsed / RETURN_TIME);
    if (piece.parent) orient(piece, turn.original + turn.offset * (1 - smooth(t)));
    if (t === 1 || !piece.parent) returning.delete(piece);
  }
}

function close(): void {
  if (!looking) return;
  const { from, visible, idle, piece, original, size } = looking;
  looking.unbind();
  const angle = piece.rotation.y - original;
  if (angle && piece.parent) {
    if (reducedMotion()) orient(piece, original);
    else returning.set(piece, { original, size, offset: Math.atan2(Math.sin(angle), Math.cos(angle)), elapsed: 0 });
  }
  looking = null;
  $('#decor-look').classList.add('hidden');
  document.body.classList.remove('spot-shown');
  stageCamera(null, reducedMotion());
  G.player.show(visible);
  G.player.idle = idle;
  closedFrom(from);
}

dialog({ open: () => !!looking, close });
villageUse('decor', {
  use(from) {
    const spot = Number(from.id.replace('shopDecor', ''));
    const shop = shopDecor();
    if (!shop || !(spot >= 0 && spot < SHOP_SPOTS) || looking) return;
    const id = shop.shownAt(spot);
    const piece = shop.holderAt(spot).children.find((child) => child.userData.curio === id);
    if (!id || !piece) return;
    showVillageCard(null);
    openPanels(null);
    const hero = G.player;
    // Keep the lens centred on the turn axis. A turning lid or handle changes the live bounds.
    const bounds = boundsOf(piece);
    const centre = piece.getWorldPosition(new Vec3());
    centre.y = (bounds.min.y + bounds.max.y) / 2;
    // Reopening catches the piece where it is, without adopting that angle as its resting pose.
    const pending = returning.get(piece);
    returning.delete(piece);
    looking = { from, spot, id, piece, visible: hero.obj.visible, idle: hero.idle, centre,
      size: pending?.size ?? bounds.getSize(new Vec3()), original: pending?.original ?? piece.rotation.y,
      logZoom: new CameraAxis(), zooming: false, unbind: bindInspection(turnBy, zoomBy) };
    hero.idle = true;
    hero.vel.set(0, 0, 0);
    hero.walkTo = null;
    hero.show(false);
    $('#dl-name').textContent = DECOR[id].name;
    $('#dl-story').textContent = DECOR[id].line;
    priceTag($('#decor-look .db-tag'), id);
    $('#decor-look').classList.remove('hidden');
    document.body.classList.add('spot-shown');
    frame(looking);
  },
  leave: close,
  shows: (o) => looking?.from === o,
});

screen({
  init() {
    drawDecorLook();
    $('.dl-out').onclick = () => zoomBy(1 / 1.2);
    $('.dl-in').onclick = () => zoomBy(1.2);
    $('.dl-back').onclick = () => { sfx.click(); close(); };
    $('.dl-talk').onclick = () => {
      if (!looking) return;
      const { spot, id } = looking;
      close();
      const counter = villageObject('shopCounter');
      if (!counter || shopDecor()?.shownAt(spot) !== id) return;
      askAbout(spot);
      goUse(counter);
    };
    addEventListener('resize', () => { if (looking) frame(looking, true); });
  },
  frame() {
    if (returning.size) stepReturns();
    if (looking && shopDecor()?.shownAt(looking.spot) !== looking.id) close();
    if (looking) stepZoom(looking);
    if (looking && !G.menuOpen && isDown('r')) {
      const way = isDown('shiftleft') || isDown('shiftright') ? -1 : 1;
      turnBy(way * Math.PI / 2 * G.dt);
    }
  },
});
