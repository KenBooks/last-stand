// The exhibits a Homestead shows its guests (`uiStates/furnitureExhibits.ts`): every class's weapons, each school
// of them, in the glass case, his suit on the armour stand and the rack of all, sent as a guest's snapshot and
// read back; then the case following what the local hero wears as it changes, in view.
import { CLASS_IDS, CLASSES } from '../../../../src/data/classes/index';
import { exhibitsForGuests, readExhibits, type Outfit } from '../../../../src/furniture/game/displayGear';
import { invitations, visitHome } from '../../../../src/game/home';
import { ownRecords, writeHome } from '../../../../src/game/rooms';
import { stageCamera } from '../../../../src/core/renderer';
import { basesFor, gearOf, makeItem } from '../../../../src/loot/items';
import { G } from '../../../../src/state';
import { furnitureNode } from '../../../../src/furniture/world/furniture';
import { Mesh, Vec3, type Node } from '../../../../src/engine/api/index.ts';
import type { Lab } from '../lab';
import { everyFrame, pictures, squareCrop, type PartCanary } from './uiFurnitureKit';

/** where the display stands */
const AT = { x: 1.25, z: 7.25 };
/** the guest's visit the exhibits are shown to */
const VISIT = 'Workshop';
/** the displays that hold gear */
type Display = 'weaponCase' | 'rack' | 'armour';

/** The local box a weapon must stay inside on the glass case (`glass`) or the rack, as half sizes and a middle. */
function extentIn(point: Vec3, glass: boolean): number {
  if (glass) return Math.max(Math.abs(point.x) / .67, Math.abs(point.y) / .231, Math.abs(point.z - .116) / .101);
  return Math.max(Math.abs(point.x) / .178, Math.abs(point.y - .789) / .574, Math.abs(point.z - .153) / .089);
}

/**
 * The installed copy measured in its frame after scaling: every point inside the display, reaching most of it,
 * and the base it shows `base`. A centred but oversized item, the wrong model and an empty display all fail.
 */
function inside(frame: Node, base: string, glass: boolean): void {
  const inverse = frame.matrixWorld.clone().invert();
  const point = new Vec3();
  let count = 0;
  let reach = 0;
  let span = 0;
  frame.traverseVisible((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    const toLocal = inverse.clone().multiply(mesh.matrixWorld);
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(toLocal);
      const extent = extentIn(point, glass);
      if (!(extent < 1)) throw new Error(`${base} outside ${glass ? 'glass' : 'rack'}: ${point.toArray()}`);
      reach = Math.max(reach, extent);
      span = Math.max(span, glass ? Math.abs(point.x) : Math.abs(point.y - .789));
      count++;
    }
  });
  if (frame.userData.displayBase !== base || count < 100 || reach < .74 || span < .235) {
    throw new Error(`Incorrect display for ${base}, half span ${span}`);
  }
}

/** A guest's visit to the Homestead, its exhibits set by each show. */
function guestVisit() {
  return {
    name: VISIT, entry: 1, layout: {}, records: ownRecords(), guests: new Set<string>(), pieces: new Map(),
    turns: new Map(), exhibits: { active: 'mage', outfits: [] as Outfit[] }, circlet: false, medallion: false,
    charge: 0,
  };
}

/** `outfits` shown on display `id` as a guest's snapshot reads them, each checked on it as built. */
async function show(lab: Lab, visit: ReturnType<typeof guestVisit>, id: Display, outfits: Outfit[]): Promise<void> {
  const active = outfits[0].hero;
  visit.layout = { [id]: { ...AT, turn: 0 } };
  const sent = exhibitsForGuests(visit.layout, { active, outfits });
  visit.exhibits = readExhibits(JSON.parse(JSON.stringify(sent)))!;
  if (!visit.exhibits) throw new Error(`Rejected display for ${active}`);
  writeHome();
  const glass = id === 'weaponCase';
  const suit = id === 'armour';
  const look = new Vec3(AT.x, glass ? 1.045 : suit ? 1 : .801, AT.z);
  const pos = look.clone().add(glass ? new Vec3(1.14, 1.29, 3.71) : new Vec3(.95, .88, suit ? 5.12 : 4.29));
  stageCamera({ pos, look, fov: 30 }, true);
  const root = furnitureNode(id);
  await lab.step(1);
  const ready = () => outfits.every((outfit) => root.getObjectByName(`Exhibit ${outfit.hero}`));
  for (let n = 0; n < 100 && !ready(); n++) await lab.step(2);
  if (!ready()) throw new Error(`Missing ${active} on ${id}`);
  stageCamera({ pos, look, fov: 30 }, true);
  await lab.step(3);
  for (const outfit of outfits) {
    const frame = root.getObjectByName(`Exhibit ${outfit.hero}`)!;
    if (!suit) {
      inside(frame, outfit.gear.weapon!, glass);
      continue;
    }
    for (const slot of ['head', 'chest', 'hands']) {
      if (!frame.getObjectByName(`Mounted ${slot}`)) throw new Error(`Missing ${active} ${slot}`);
    }
  }
}

/** Every class's weapons, each school of them, in the glass case, his suit on the stand, and all on the rack. */
async function everyClass(lab: Lab, visit: ReturnType<typeof guestVisit>): Promise<void> {
  const crop = squareCrop();
  const rack: Outfit[] = [];
  for (const hero of CLASS_IDS) {
    const cls = CLASSES[hero];
    const wear = (slot: 'head' | 'chest' | 'hands') => makeItem({
      slot, cls, base: basesFor(slot, cls)[0], rarity: 'epic',
    });
    const suit = { head: wear('head'), chest: wear('chest'), hands: wear('hands') };
    for (const base of basesFor('weapon', cls)) {
      for (const school of cls.schools?.roll ?? [undefined]) {
        const weapon = makeItem({ slot: 'weapon', cls, base, school, rarity: 'rare' });
        const outfit = { hero, gear: gearOf(cls, { weapon, ...suit }), dye: null };
        if (!rack.some((shown) => shown.hero === hero)) rack.push(outfit);
        await show(lab, visit, 'weaponCase', [outfit]);
        const name = `glass-${base.replaceAll(' ', '-')}${school ? `-${school}` : ''}`;
        pictures.push(await lab.screenNow(name, [], crop));
      }
    }
    await show(lab, visit, 'armour', [{ hero, gear: gearOf(cls, suit), dye: null }]);
    pictures.push(await lab.screenNow(`suit-${hero}`, [], crop));
  }
  await show(lab, visit, 'rack', rack);
  pictures.push(await lab.screenNow('rack-all', [], crop));
  visit.exhibits = { active: 'mage', outfits: [] };
  await lab.step(3);
  if (rack.some((outfit) => furnitureNode('rack').getObjectByName(`Exhibit ${outfit.hero}`))) {
    throw new Error('Stale rack');
  }
}

/** The local hero's own case, kept in view while his weapon is swapped and then taken off: it follows each. */
async function ownCase(lab: Lab): Promise<void> {
  visitHome('');
  const profile = G.profile;
  const equipped = profile.equipped;
  const cls = CLASSES[profile.classId];
  const key = `Exhibit ${profile.classId}`;
  const root = furnitureNode('weaponCase');
  try {
    writeHome({ weaponCase: { ...AT, turn: 1 } });
    for (const base of basesFor('weapon', cls).slice(0, 2)) {
      const weapon = makeItem({ slot: 'weapon', cls, base, rarity: 'legendary' });
      profile.equipped = { ...equipped, weapon };
      await lab.step(2);
      for (let n = 0; n < 100 && !root.getObjectByName(key); n++) await lab.step(2);
      const frame = root.getObjectByName(key);
      if (!frame || profile.equipped.weapon !== weapon) throw new Error('Equipped item not copied');
      inside(frame, base, true);
    }
    profile.equipped = { ...equipped, weapon: undefined };
    await lab.step(2);
    if (root.getObjectByName(key)) throw new Error('Case kept unequipped gear');
  } finally {
    profile.equipped = equipped;
  }
}

/** Every class's exhibits shown as a guest sees them, by the guest's snapshot and the room's own updater. */
export async function exhibits(lab: Lab): Promise<void> {
  const visit = guestVisit();
  invitations.set(VISIT, visit);
  visitHome(VISIT);
  try {
    await everyClass(lab, visit);
    await ownCase(lab);
  } finally {
    visitHome('');
    invitations.delete(VISIT);
    writeHome();
  }
}

/**
 * A canary for `exhibits`: every exhibit in the glass case drawn half as large again within its frame, past its glass
 * (the frame itself scaled would scale the space the exhibit is measured in, and change nothing).
 */
export const CASE_OVERFULL: PartCanary = {
  name: 'outside glass',
  what: 'the glass case\'s exhibits scaled 1.5 times',
  plant: (lab) => everyFrame(lab, () => {
    for (const frame of furnitureNode('weaponCase').children) {
      if (!frame.name.startsWith('Exhibit ')) continue;
      for (const model of frame.children) model.scale.setScalar(1.5);
    }
  }),
};
