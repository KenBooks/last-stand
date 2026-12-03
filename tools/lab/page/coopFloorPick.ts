// `lab coop --scenarios floor-pick`'s page side (node/coopFloorPick.mjs drives it): a partner's gear thrown on the
// village's floor, picked up over the shoulder and through the eyes with Alt's cursor, as a player does it (from play:
// "in village cannot pick up items dropped by other players in 1st person or 3rd person view (using Alt)"). Under
// mouse look the pointer is locked, and a locked mouse's events say where it was as the lock was taken (the lab plays
// the lock as the browser holds it), so the floor read its names there, not under the cursor Alt holds.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import * as renderer from '../../../src/core/renderer';
import { CAMERA, RUN } from '../../../src/data/balance';
import { project } from '../../../src/ui/floaters';
import { labelAt } from '../../../src/ui/overlay/layer';
import { dropNameAt, groundDrops, throwItem } from '../../../src/game/groundItems';
import { groundHeight } from '../../../src/world/ground';
import { rollDrop } from '../../../src/loot/items';
import { pointerWanted } from '../../../src/core/input';
import { closeDialogs, dialogOpen } from '../../../src/ui/dialogs';
import type { Lab, PagePoint } from './lab';

/** how far before the partner the item is thrown (m: on the screen in both close views) */
const AHEAD = 4;
/** the frames the camera is given to settle in a view, and for the lock to be taken */
const SETTLE_FRAMES = 30;
/** how far over a drop's point on the screen its name is looked for (css px: the name stands on it, its box a little
 *  off the point as the view's scale and the label's room round it have it) */
const NAME_PROBES_PX = [4, 8, 12, 16, 0];
/** the mouse's moves to the name, in hops (a locked mouse tells each as movement alone) */
const HOPS = 6;
/** how far beside the name the canary clicks (css px) */
const ASIDE_PX = 220;
/** where the mouse may stand as the lock is taken, as shares of the window across and down:
 *  on no control (mouse look takes the lock on any press the browser counts as the player's, `wantPointerLock` in
 *  core/input.ts, but a control's press does what it does), half a screen's side from the name, so a click read at
 *  the lock's point picks nothing by chance */
const LOCK_SPOTS = [[0.2, 0.5], [0.8, 0.5], [0.2, 0.3], [0.8, 0.3], [0.5, 0.3]];
/** how far a lock's spot stands at least from the name (css px) */
const LOCK_CLEAR_PX = 160;
/** the V presses that go round every view */
const VIEW_PRESSES = 3;

/** An item of the partner's class thrown on the floor before him, as this game's player throws one. */
export function coopThrowBeforePartner(): boolean {
  const partner = G.players.find((player) => !player.local);
  if (!partner) return false;
  const way = new Vec3(Math.sin(partner.facing), 0, Math.cos(partner.facing));
  const at = partner.pos.clone().addScaledVector(way, AHEAD);
  throwItem(rollDrop(partner.cls, 1, 0), { x: at.x, z: at.z });
  return true;
}

/** What this game's floor and stash hold: the drops lying, and the stash's count. */
export function coopFloorHeld(): { drops: number; stash: number } {
  return { drops: groundDrops().length, stash: G.profile.inventory.length };
}

/** Where the newest drop's name is on this game's screen, or null where it isn't shown there. */
function nameOnScreen(): PagePoint | null {
  const drops = groundDrops();
  const drop = drops[drops.length - 1];
  if (!drop) return null;
  const at = project(drop.x, groundHeight(drop.x, drop.z) + 0.5, drop.z);
  if (at.behind) return null;
  const label = NAME_PROBES_PX.map((up) => labelAt(at.x, at.y - up)).find((found) => found) ?? null;
  // (its box's middle: aimed 4 px over its anchor, the name's edge, Alt's cursor landed a few px off and missed it as
  // often as not)
  return label ? { x: label.box.x + label.box.w / 2, y: label.box.y + label.box.h / 2 } : null;
}

/** Whether a control (a button, a link, a field, a panel) takes a press at `spot`. */
function onControl(spot: PagePoint): boolean {
  const at = document.elementFromPoint(spot.x, spot.y);
  return !at || Boolean(at.closest('button, a, input, select, textarea, [role="button"], .panel, .btn'));
}

/** Where the mouse stands as the lock is taken: a spot of `LOCK_SPOTS` on no control, clear of the name
 *  `target`, from which the mouse can move as far as the cursor must go from the crosshair `middle` in the window. */
function lockSpot(target: PagePoint, middle: PagePoint): PagePoint | null {
  for (const [across, down] of LOCK_SPOTS) {
    const spot = { x: innerWidth * across, y: innerHeight * down };
    const end = { x: spot.x + target.x - middle.x, y: spot.y + target.y - middle.y };
    const inside = end.x > 0 && end.x < innerWidth && end.y > 0 && end.y < innerHeight;
    const clear = Math.hypot(spot.x - target.x, spot.y - target.y) > LOCK_CLEAR_PX;
    if (inside && clear && !onControl(spot)) return spot;
  }
  return null;
}

/** The view cycled to `view` by V, as a player does: main.ts holds the view it was last cycled to and puts the
 *  camera back in it each frame, so set on the camera alone it was top-down again a frame later. */
async function cycleTo(lab: Lab, view: renderer.ViewMode): Promise<boolean> {
  for (let press = 0; press < VIEW_PRESSES && renderer.viewMode() !== view; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(2);
  }
  return renderer.viewMode() === view;
}

/** The mouse moved from `from` to `to` in hops, a frame after each, Alt held through them. */
async function hopTo(lab: Lab, from: PagePoint, to: PagePoint): Promise<void> {
  for (let hop = 1; hop <= HOPS; hop++) {
    const share = hop / HOPS;
    await lab.mouseTo({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });
    await lab.step(1, () => ({ keys: ['altleft'] }));
  }
}

/**
 * This game's hero, in `view` facing the newest drop with the pointer locked for mouse look, holds Alt, moves its
 * cursor onto the drop's name and clicks: whether the name was on the screen to click. `canary` clicks beside it.
 */
export async function coopPickWithAlt(lab: Lab, { view, canary }: { view: 'third' | 'first'; canary: boolean }):
  Promise<{ named: boolean; said?: string }> {
  if (G.profile.inventory.length >= RUN.stores.inventory) G.profile.inventory.pop();
  // (Play together, which opened the room, put away as a player does before walking off: a dialog up holds mouse look
  // off, main.ts)
  closeDialogs();
  const drop = groundDrops().at(-1);
  if (!drop) return { named: false };
  const hero = G.player;
  hero.facing = Math.atan2(drop.x - hero.pos.x, drop.z - hero.pos.z);
  if (!await cycleTo(lab, view)) {
    throw new Error(`lab: floor-pick: V never came to the ${view} view (${renderer.viewMode()})`);
  }
  const turn = Math.atan2(Math.sin(hero.facing - Math.PI - renderer.cameraYaw()), Math.cos(hero.facing - Math.PI -
    renderer.cameraYaw()));
  renderer.lookBy(-turn / CAMERA.lookSpeed, 0);
  await lab.step(SETTLE_FRAMES);
  const name = nameOnScreen();
  if (!name) return { named: false };
  const middle = { x: innerWidth / 2, y: innerHeight / 2 };
  const target = canary ? { x: name.x + ASIDE_PX, y: name.y } : name;
  // (Alt's cursor sets off from the crosshair and goes as the mouse moves, so the mouse goes as far from where the
  // lock was taken, staying in the window)
  const lockedAt = lockSpot(target, middle);
  if (!lockedAt) throw new Error('lab: floor-pick: no spot off the controls to take the lock at, clear of the name');
  lab.pointerLock(true);
  await lab.mouseTo(lockedAt);
  if (document.pointerLockElement !== G.renderer.domElement) await lab.click(lockedAt);
  await lab.step(SETTLE_FRAMES);
  if (document.pointerLockElement !== G.renderer.domElement) {
    const at = document.elementFromPoint(lockedAt.x, lockedAt.y);
    throw new Error(`lab: floor-pick: the lock was not taken (mouse look wanted ${pointerWanted()}, `
      + `view ${renderer.viewMode()}, menu open ${G.menuOpen}, a dialog ${dialogOpen()}, `
      + `clicked on ${at?.id || at?.tagName})`);
  }
  const end = { x: lockedAt.x + target.x - middle.x, y: lockedAt.y + target.y - middle.y };
  await lab.keyDown('AltLeft');
  await lab.step(1, () => ({ keys: ['altleft'] }));
  await hopTo(lab, lockedAt, end);
  const said = cursorSaid(name);
  await lab.click(end);
  await lab.step(1, () => ({ keys: ['altleft'] }));
  await lab.keyUp('AltLeft');
  await lab.step(1);
  // (back top-down, where the game lets go of the lock itself, before the lab stops playing it: let go by the lab
  // first, the game heard the player's Esc and opened the pause menu, and the next view took no lock)
  await cycleTo(lab, 'top');
  await lab.step(SETTLE_FRAMES);
  lab.pointerLock(false);
  return { named: true, said };
}

/** Where Alt's cursor stood as the click went, against the name: what a failed pick's line says. */
function cursorSaid(name: PagePoint): string {
  const cursor = document.getElementById('alt-cursor');
  const shown = !!cursor && !cursor.classList.contains('hidden');
  const placed = cursor ? new DOMMatrix(getComputedStyle(cursor).transform) : null;
  const at = placed ? `${Math.round(placed.e)},${Math.round(placed.f)}` : 'none';
  const onLabel = placed ? !!labelAt(placed.e, placed.f) : false;
  const onDrop = placed ? dropNameAt(placed.e, placed.f) : false;
  const over = onDrop ? 'on a drop\'s name' : onLabel ? 'on a label not a drop\'s' : 'on no label';
  return `Alt's cursor ${shown ? 'shown' : 'hidden'} at ${at} (${over}), `
    + `the name at ${Math.round(name.x)},${Math.round(name.y)}`;
}
