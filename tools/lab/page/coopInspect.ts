// `lab coop --scenarios inspect`'s page side (node/coopInspect.mjs drives it): with a village object and a partner both
// in reach, E goes to the one the player aims at (game/useAim.ts; from the owner's review of #1127: "In top down, mouse
// pointer wins. In 3rd or 1st person - either the direction of looking, or mouse again, if ALT is held"). Each game's
// hero is stood where the node says; this game aims (the mouse from above, the view turned onto it in the close views,
// Alt's cursor moved onto it), reads what E would use (the object named over it, the touch Use button's offer), presses
// E and reads what opened, or clicks its partner from above.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { groundHeight } from '../../../src/world/ground';
import { faceCamera, settleCamera, viewMode, type ViewMode } from '../../../src/core/renderer';
import type { VillageObject } from '../../../src/data/village';
import { labelSays, objectNear, villageObject } from '../../../src/game/village';
import { useOf } from '../../../src/game/villageUses';
import { objectAimedAt, objectNearAt, useOffered } from '../../../src/game/keyTakers';
import { aimPoint, holdLooseAim } from '../../../src/game/useAim';
import { VILLAGE_OBJECTS } from '../../../src/data/village';
import { closeInspect, holdObjectsFirst, inspectOpen, partnerAimedAt } from '../../../src/ui/screens/inspect/inspect';
import { closeDialogs } from '../../../src/ui/dialogs';
import { openPanels } from '../../../src/ui/menus';
import { project } from '../../../src/ui/floaters';
import type { Lab, PagePoint } from './lab';
import { hopsTo, takeLock } from './cursor';

/** how far beside the hero the partner stands (m, between their middles): bunched up, nearer than the object */
const BESIDE = 0.7;
/** frames left after a press or a click for the page to follow it */
const SETTLE = 15;
/** how far a spot away from every object keeps from each one's reach (m), and from any prop (m past its circle) */
const OBJECTS_CLEAR = 2;
const PROPS_CLEAR = 1.2;
/** Kenneth's stand at the stash (his picture of 3 Dec 2026): he at the chest's left, his partner right beside it on
 *  its right, both in its reach, his partner nearer him than the chest's middle (m: across, and out from its middle
 *  toward its stand) */
const CHEST_SIDES = { hero: [-0.55, 1.5], partner: [0.55, 1.3] } as const;
/** the V presses that go round every view */
const VIEW_PRESSES = 3;
/** the turns of the view that bring a thing under the crosshair, and how near its middle it must come (px across) */
const CENTRING_TURNS = 10;
const CENTRED = 3;
/** a first try's turn past the way from the hero to the thing (rad), the turn the next tries are found from */
const FIRST_TURN = 0.1;
/** Alt as the keyboard sends it and as the game names it */
const ALT = { code: 'AltLeft', name: 'altleft' } as const;

/** Where the hero and his partner stand: x, z and the way the hero faces. */
export interface Spots { host: [number, number, number]; guest: [number, number, number] }

/** Whether (`x`, `z`) is clear of every prop and wall circle by `PROPS_CLEAR`. */
const clearOfProps = (x: number, z: number): boolean =>
  G.arena.obstacles.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + PROPS_CLEAR);

/** Whether (`x`, `z`) is out of every village object's reach by `OBJECTS_CLEAR`. */
const awayFromObjects = (x: number, z: number): boolean =>
  VILLAGE_OBJECTS.every((o) => Math.hypot(o.at[0] - x, o.at[1] - z) > o.reach + OBJECTS_CLEAR);

/** The spots at object `id` (its stand, the hero facing it, the partner beside him), or with `id` 'open' a pair of
 *  spots near the chest out of every object's reach. */
export function coopInspectSpots(_lab: Lab, { id }: { id: string }): Spots | null {
  if (id === 'chest-sides') return chestSides();
  if (id === 'open') {
    const chest = villageObject('chest')!;
    for (let ring = 5; ring <= 14; ring++) {
      for (let step = 0; step < 16; step++) {
        const a = (step / 16) * Math.PI * 2;
        const x = chest.at[0] + Math.sin(a) * ring, z = chest.at[1] + Math.cos(a) * ring;
        const gx = x + BESIDE, gz = z;
        if ([[x, z], [gx, gz]].every(([px, pz]) => clearOfProps(px, pz) && awayFromObjects(px, pz))) {
          return { host: [x, z, 0], guest: [gx, gz, 0] };
        }
      }
    }
    return null;
  }
  const o = villageObject(id);
  if (!o) return null;
  const [x, z] = o.stand;
  const facing = Math.atan2(o.at[0] - x, o.at[1] - z);
  // (beside him, square to the way he faces)
  const gx = x + Math.cos(facing) * BESIDE, gz = z - Math.sin(facing) * BESIDE;
  return { host: [x, z, facing], guest: [gx, gz, facing] };
}

/** Kenneth's stand at the stash (`CHEST_SIDES`), the hero facing the chest, across it as its stand faces it. */
function chestSides(): Spots {
  const chest = villageObject('chest')!;
  const outX = chest.stand[0] - chest.at[0], outZ = chest.stand[1] - chest.at[1];
  const out = Math.hypot(outX, outZ);
  const ux = outX / out, uz = outZ / out;
  const spot = ([across, outward]: readonly number[]): [number, number] =>
    [chest.at[0] + uz * across + ux * outward, chest.at[1] - ux * across + uz * outward];
  const [x, z] = spot(CHEST_SIDES.hero);
  const [gx, gz] = spot(CHEST_SIDES.partner);
  const facing = Math.atan2(chest.at[0] - x, chest.at[1] - z);
  return { host: [x, z, facing], guest: [gx, gz, facing] };
}

/** This game's view cycled to `view` by V, as a player does (main.ts holds the view it was last cycled to), the
 *  camera behind the hero again: whether it came to it. */
export async function coopInspectView(lab: Lab, { view }: { view: ViewMode }): Promise<boolean> {
  for (let press = 0; press < VIEW_PRESSES && viewMode() !== view; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(2);
  }
  faceCamera(G.player.facing);
  settleCamera(G.player.pos);
  await lab.step(SETTLE);
  return viewMode() === view;
}

/** This game's hero stood at (`x`, `z`) facing `facing`, nothing open, his camera there at once. */
export function coopInspectStand(_lab: Lab, { at }: { at: [number, number, number] }): void {
  const [x, z, facing] = at;
  closeInspect();
  closeDialogs();
  openPanels(null);
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  faceCamera(facing);
  settleCamera(G.player.pos);
}

/** What E would do on this game now, and what's open. */
export interface InspectSeen {
  /** what E goes to: 'partner', an object's id, or 'none' */
  target: string;
  /** where the aim stands on the screen (css px; null on touch), and how much it's on the object in reach (`aimScore`:
   *  a way along its ray to one met, m; past 1000 one missed) */
  aimAt: { x: number; y: number } | null;
  objectAim: number;
  /** the object E uses (null: none, or E taken from it) */
  object: string | null;
  /** what its name over it says (its verb, near it) */
  says: string | null;
  /** what the touch Use button offers in the object's place (null: the object's) */
  offer: string | null;
  /** whether an object is in reach at all, however E is taken */
  inReach: boolean;
  /** whether the partner window is up, and whether the object's own is */
  inspect: boolean;
  opened: string | null;
  /** how far each partner's copy stands from this game's hero (m) */
  partners: number[];
}

/** What E would do here and what's open, as this game has it now. */
export function coopInspectSeen(): InspectSeen {
  const o = objectNear();
  const opened = VILLAGE_OBJECTS.find((each) => useOf(each.use).shows(each))?.id ?? null;
  const partners = G.players.filter((p) => !p.local)
    .map((p) => Math.round(Math.hypot(p.pos.x - G.player.pos.x, p.pos.z - G.player.pos.z) * 100) / 100);
  const offer = useOffered()?.verb ?? null;
  const target = offer?.startsWith('Inspect') ? 'partner' : o?.id ?? 'none';
  return {
    target, aimAt: aimPoint(), objectAim: Math.round(objectAimedAt() * 100) / 100, object: o?.id ?? null,
    says: o ? labelSays(o).says : null, offer,
    inReach: objectNearAt() < Infinity, inspect: inspectOpen(), opened, partners,
  };
}

/** An object in reach keeping E from the partner wherever the aim is on this game (`on`), as #1127's first round had
 *  it: the canary. */
export function coopInspectHold(_lab: Lab, { on }: { on: boolean }): void {
  holdObjectsFirst(on);
}

/** What the aim is put on: the object of `id`, the partner, or between them (in the close views where E's aim is on
 *  both alike, from above the middle between them). */
export type AimOn = 'object' | 'partner' | 'between';

/** The middle of the object's top, where a player points at it: its column's middle, low in it, lay behind the
 *  partner's body from above beside the chest, so the pointer put there was on him (m). */
const objectTop = (o: VillageObject): Vec3 => new Vec3(o.at[0], groundHeight(o.at[0], o.at[1]) + o.tall, o.at[1]);

/** The partner's middle, his body's (m). */
function partnerMiddle(): Vec3 {
  const partner = G.players.find((p) => !p.local);
  if (!partner) throw new Error('lab: inspect: no partner to aim at');
  return new Vec3(partner.pos.x, partner.obj.position.y + partner.model.height * 0.5, partner.pos.z);
}

/** Where `point` is on the screen (css px, whole), or null where it's behind the camera or off the screen. */
function onScreen(point: Vec3): PagePoint | null {
  const at = project(point.x, point.y, point.z);
  const inside = !at.behind && at.x > 0 && at.y > 0 && at.x < innerWidth - 1 && at.y < innerHeight - 1;
  return inside ? { x: Math.round(at.x), y: Math.round(at.y) } : null;
}

/** How far across from the crosshair `point` stands with the view turned to `facing` (px; NaN: behind it). */
async function offCentre(lab: Lab, point: Vec3, facing: number): Promise<number> {
  faceCamera(facing);
  settleCamera(G.player.pos);
  await lab.step(1);
  const at = project(point.x, point.y, point.z);
  return at.behind ? Number.NaN : at.x - innerWidth / 2;
}

/** The close view turned until `point` stands under the crosshair, as a player turns the view onto a thing (the view
 *  stands over his shoulder, so the way from him to it is a first try, then found by the secant): how far off it ended
 *  (px across). */
/** the halvings of the turn between the object and the partner that find where E's aim is on both alike */
const EVEN_HALVINGS = 14;

/** the way the view was last turned to by `centredOn` (rad, as `faceCamera` takes it) */
let centredFacing = 0;

async function centredOn(lab: Lab, point: Vec3): Promise<number> {
  let before = Math.atan2(point.x - G.player.pos.x, point.z - G.player.pos.z);
  let offBefore = await offCentre(lab, point, before);
  let now = before + FIRST_TURN;
  let off = await offCentre(lab, point, now);
  for (let turn = 0; turn < CENTRING_TURNS && !(Math.abs(off) <= CENTRED); turn++) {
    if (!Number.isFinite(off) || !Number.isFinite(offBefore) || off === offBefore) break;
    const next = now - off * (now - before) / (off - offBefore);
    before = now;
    offBefore = off;
    now = next;
    off = await offCentre(lab, point, now);
  }
  centredFacing = now;
  return off;
}

/** How much more the aim is on the object than on the partner with the view turned to `facing` (less than 0: the
 *  object's). */
async function objectOverPartner(lab: Lab, facing: number): Promise<number> {
  faceCamera(facing);
  settleCamera(G.player.pos);
  await lab.step(1);
  const partner = G.players.find((p) => !p.local)!;
  return objectAimedAt() - partnerAimedAt(partner);
}

/** The close view turned between the object and the partner to where E's aim is on both alike, as the game scores
 *  them: the turn where a flicker would show (`coopInspectSteady`). */
async function evenBetween(lab: Lab, objectAt: Vec3, partnerAt: Vec3): Promise<void> {
  await centredOn(lab, objectAt);
  let objects = centredFacing;
  await centredOn(lab, partnerAt);
  let partners = centredFacing;
  for (let halving = 0; halving < EVEN_HALVINGS; halving++) {
    const middle = (objects + partners) / 2;
    if (await objectOverPartner(lab, middle) < 0) objects = middle;
    else partners = middle;
  }
  centredFacing = (objects + partners) / 2;
  faceCamera(centredFacing);
  settleCamera(G.player.pos);
}

/** Where the aim came to rest: the view, what it's on, whether Alt's cursor holds it, and how far off it is (px). */
export interface Aimed { view: ViewMode; on: AimOn; alt: boolean; off: number; at: PagePoint | null }

/**
 * This game's aim put `on` the object of `id` or its partner, as the player aims in the view it's in: from above the
 * mouse on it (the lab's `aim`, which every frame puts the game's mouse over); in the close views the view turned until
 * it's under the crosshair, or with `alt` the view
 * turned onto the object and Alt's cursor moved onto `on` (held until `coopInspectLetGo`).
 */
export async function coopInspectAim(lab: Lab, { id, on, alt = false }: { id: string; on: AimOn; alt?: boolean }):
  Promise<Aimed> {
  const object = villageObject(id);
  if (!object) throw new Error(`lab: inspect: no object ${id}`);
  const view = viewMode();
  const objectAt = objectTop(object);
  const partnerAt = partnerMiddle();
  const between = objectAt.clone().lerp(partnerAt, 0.5);
  if (view !== 'top' && !alt && on === 'between') {
    await evenBetween(lab, objectAt, partnerAt);
    await lab.step(SETTLE);
    return { view, on, alt, off: 0, at: null };
  }
  if (view !== 'top' && !alt) {
    const off = await centredOn(lab, on === 'object' ? objectAt : partnerAt);
    await lab.step(SETTLE);
    return { view, on, alt, off, at: null };
  }
  if (alt) {
    await centredOn(lab, objectAt);
    await takeLock(lab);
    await lab.keyDown(ALT.code);
    lab.keysHeld.add(ALT.name);
    await lab.step(1);
  }
  const point = on === 'object' ? objectAt : on === 'partner' ? partnerAt : between;
  const to = onScreen(point);
  if (!to) throw new Error(`lab: inspect: the aim on ${on === 'object' ? id : on} is off the screen`);
  if (alt) {
    // (Alt's cursor moved by the mouse from the crosshair, where it shows)
    for (const hop of hopsTo({ x: Math.round(innerWidth / 2), y: Math.round(innerHeight / 2) }, to)) {
      await lab.mouseTo(hop);
      await lab.step(1);
    }
  } else lab.aim = point;
  await lab.step(SETTLE);
  return { view, on, alt, off: 0, at: to };
}

/** Alt let go and the pointer's lock with it, where the aim held them: the view taken to the top first, where the game
 *  lets go of the lock itself (a lock lost in a close view is the player's Esc, and the pause menu opened). */
export async function coopInspectLetGo(lab: Lab): Promise<void> {
  if (lab.keysHeld.delete(ALT.name)) await lab.keyUp(ALT.code);
  await lab.step(1);
  await coopInspectView(lab, { view: 'top' });
  lab.pointerLock(false);
  await lab.step(SETTLE);
}

/** How many times what E goes to changed over `frames` frames, the aim moved a little either way of where it was put
 *  each frame, as a hand on a mouse never stands still: from above the mouse `jitter` m over the ground, in the close
 *  views the view turned `turn` rad. */
export async function coopInspectSteady(lab: Lab, { frames, jitter, turn, loose = false }: Steadied):
  Promise<{ changes: number; targets: string[] }> {
  holdLooseAim(loose);
  try {
    return await steadyFor(lab, { frames, jitter, turn });
  } finally {
    holdLooseAim(false);
  }
}

/** How `coopInspectSteady` moves the aim: its frames, the mouse's move (m) from above, the view's turn (rad) in the
 *  close views, and `loose` the canary, E traded at any better aim (`holdLooseAim`). */
export interface Steadied { frames: number; jitter: number; turn: number; loose?: boolean }

async function steadyFor(lab: Lab, { frames, jitter, turn }: Steadied):
  Promise<{ changes: number; targets: string[] }> {
  const start = lab.aim.clone();
  const facing = centredFacing;
  const top = viewMode() === 'top';
  const targets: string[] = [];
  let changes = 0;
  let last = coopInspectSeen().target;
  for (let frame = 0; frame < frames; frame++) {
    const side = frame % 2 === 0 ? 1 : -1;
    if (top) lab.aim = start.clone().add(new Vec3(side * jitter, 0, -side * jitter));
    else faceCamera(facing + side * turn);
    await lab.step(1);
    const now = coopInspectSeen().target;
    if (now !== last) changes++;
    if (!targets.includes(now)) targets.push(now);
    last = now;
  }
  return { changes, targets };
}

/** E pressed on this game, and what it opened. */
export async function coopInspectPress(lab: Lab): Promise<InspectSeen> {
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(SETTLE);
  return coopInspectSeen();
}

/** What E or a click opened on this game put away. */
export async function coopInspectPutAway(lab: Lab): Promise<void> {
  closeInspect();
  closeDialogs();
  openPanels(null);
  await lab.step(SETTLE);
}

/** This game's partner clicked from above, at his middle on the screen, as the player clicks him: what opened. */
export async function coopInspectClick(lab: Lab): Promise<{ view: string; onScreen: boolean; after: InspectSeen }> {
  const partner = G.players.find((p) => !p.local);
  const view = viewMode();
  if (!partner) return { view, onScreen: false, after: coopInspectSeen() };
  const at = project(partner.pos.x, partner.obj.position.y + partner.model.height * 0.5, partner.pos.z);
  const onScreen = !at.behind && at.x > 0 && at.y > 0 && at.x < innerWidth && at.y < innerHeight;
  if (onScreen) await lab.click({ x: at.x, y: at.y });
  await lab.step(SETTLE);
  return { view, onScreen, after: coopInspectSeen() };
}
