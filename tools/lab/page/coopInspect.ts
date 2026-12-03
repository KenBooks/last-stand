// `lab coop --scenarios inspect`'s page side (node/coopInspect.mjs drives it): a village object in reach keeps E with a
// partner bunched up beside the hero (from play: "If standing very close to other and an interactable thing, like
// stash, or duels, inspecting should not work since then you cant even interact with it"). Each game's hero is stood
// where the node says; this game reads what E would use (the object named over it, the touch Use button's offer),
// presses E and reads what opened, or clicks its partner from above.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { groundHeight } from '../../../src/world/ground';
import { faceCamera, settleCamera, viewMode, type ViewMode } from '../../../src/core/renderer';
import { labelSays, objectNear, villageObject } from '../../../src/game/village';
import { useOf } from '../../../src/game/villageUses';
import { objectNearAt, useOffered } from '../../../src/game/keyTakers';
import { VILLAGE_OBJECTS } from '../../../src/data/village';
import { closeInspect, holdPartnerFirst, inspectOpen } from '../../../src/ui/screens/inspect/inspect';
import { closeDialogs } from '../../../src/ui/dialogs';
import { openPanels } from '../../../src/ui/menus';
import { project } from '../../../src/ui/floaters';
import type { Lab } from './lab';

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
  return {
    object: o?.id ?? null, says: o ? labelSays(o).says : null, offer: useOffered()?.verb ?? null,
    inReach: objectNearAt() < Infinity, inspect: inspectOpen(), opened, partners,
  };
}

/** A partner nearer than the object taking E from it on this game (`on`), as before the fix: the canary. */
export function coopInspectHold(_lab: Lab, { on }: { on: boolean }): void {
  holdPartnerFirst(on);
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
