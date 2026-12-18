// The copper still and its neighbours (`uiStates/furnitureStill.ts`, `furnitureStillFilm.ts`): the baker's counter
// and the tide globe pictured, then the still used by E: its cup filled from the stream, carried, sipped and put
// away. Its stream and tea surface move on parent nodes inside the merged cabinet, so their ends are read as drawn.
import { measureBody } from '../../../../src/entities/models/anatomy';
import { stageCamera } from '../../../../src/core/renderer';
import { writeHome } from '../../../../src/game/rooms';
import { villageObject } from '../../../../src/game/village';
import { G } from '../../../../src/state';
import { furnitureNode } from '../../../../src/furniture/world/furniture';
import { Mesh, Vec3, type Node } from '../../../../src/engine/api/index.ts';
import { goInto, standAt } from '../decorStand';
import type { Lab } from '../lab';
import { el, everyFrame, pictures, type PartCanary } from './uiFurnitureKit';

/** where the pieces stand to be pictured and used */
const AT = { x: .05, z: 6.75 };
/** the frames (of 3 steps each) at which the cup is lifted and the walk begins, stops, and the cup is drunk from */
const LIFT = 89;
const HALT = 100;
const DRINK = 121;
/** the frames pictured when the run isn't filmed */
const SHOWN = [65, 73, 85, 100, 119, 136, 147, 169];

/** The camera `dx`, `h`, `dz` off the pieces' place, aimed at `y` over it (`front` further forward), `fov` wide. */
function view(dx: number, h: number, dz: number, y: number, fov: number, front = 0): void {
  const pos = new Vec3(AT.x + dx, h, AT.z + dz);
  stageCamera({ pos, look: new Vec3(AT.x, y, AT.z + front), fov }, true);
}

/** The baker's counter and the tide globe, each placed where the still will stand and pictured. */
async function neighbours(lab: Lab): Promise<void> {
  const place = { ...AT, turn: 0 };
  writeHome({ oven: place });
  view(.115, 1.72, .91, .922, 38, .054);
  await lab.step(8);
  pictures.push(await lab.screen('bakers-counter'));
  writeHome({ tideGlobe: place });
  view(.21, 1.26, 1.29, .82, 41);
  await lab.step(8);
  pictures.push(await lab.screen('tide-globe'));
  stageCamera(null, true);
}

/** The still's moving parts, its liquids read as the meshes drawn (a frozen mesh still takes position writes). */
interface StillParts {
  tap: Node;
  valve: Node;
  stream: Node;
  surface: Node;
  vessel: Node;
  jet: Mesh;
  tea: Mesh;
}

/** The kettle placed as the still, its parts found. */
function stillParts(): StillParts {
  writeHome({ kettle: { ...AT, turn: 0 } });
  const tap = furnitureNode('kettle');
  const valve = tap.getObjectByName('still valve')!;
  const stream = tap.getObjectByName('still stream')!;
  const surface = tap.getObjectByName('still cup')!;
  const vessel = tap.getObjectByName('still vessel')!;
  const jet = stream instanceof Mesh ? stream : stream.children[0];
  const tea = surface instanceof Mesh ? surface : surface.children[0];
  if (!(jet instanceof Mesh && tea instanceof Mesh)) throw new Error('Lost the liquid meshes');
  return { tap, valve, stream, surface, vessel, jet, tea };
}

/** What the use of the still read: the walk with the cup, the sips at his lips, the hip's flexion, the tea's rise. */
class Pour {
  atLips = 0;
  walked = 0;
  carrying = 0;
  firstLevel = Infinity;
  lastLevel = -Infinity;
  readonly hero = G.player;
  readonly startPos = G.player.pos.clone();

  constructor(readonly lab: Lab, readonly parts: StillParts, readonly aim: Vec3, readonly film: boolean) {}

  /** His left hip's flexion now. */
  hip(): number {
    return measureBody(this.hero.model.joints!)['hipL.flexion'];
  }

  /** Off he walks, along the room. */
  walk(): void {
    this.hero.walkTo = new Vec3(AT.x + 3, 0, AT.z + .78);
  }

  /** A point ahead of him along his walk, to aim at. */
  along(): Vec3 {
    return new Vec3(this.hero.pos.x + 2, 1, this.hero.pos.z);
  }

  /** The stream from its spout into the cup, never outside it, the tea's surface where it meets the stream. */
  stream(frame: number): void {
    const { tap, jet, tea, surface } = this.parts;
    const top = tap.worldToLocal(jet.localToWorld(new Vec3(0, .5, 0)));
    const tip = tap.worldToLocal(jet.localToWorld(new Vec3(0, -.5, 0)));
    const level = tap.worldToLocal(tea.localToWorld(new Vec3()));
    const offAxis = Math.hypot(tip.x - .008, tip.z - .209) > .001;
    if (top.distanceTo(new Vec3(.008, .958, .209)) > .001 || tip.y < .804 || tip.y > top.y || offAxis
      || tip.y < level.y - .001) {
      throw new Error(`Still pouring outside the cup at frame ${frame}, height ${tip.y}`);
    }
    if (surface.visible && tip.distanceTo(level) < .002) {
      this.firstLevel = Math.min(this.firstLevel, level.y);
      this.lastLevel = Math.max(this.lastLevel, level.y);
    }
  }

  /** The camera from the still to his drinking hand, followed in profile whichever way the walk ended. */
  follow(frame: number): void {
    const { hero } = this;
    const pan = .5 - .5 * Math.cos(Math.PI * Math.min(1, (frame - 70) / 18));
    const u = Math.max(0, Math.min(1, (frame - 105) / 18));
    const close = .5 - .5 * Math.cos(Math.PI * u);
    const toHand = new Vec3(hero.pos.x + .13, .96 + .41 * close, hero.pos.z);
    const look = new Vec3(AT.x, 1.12, AT.z + .45).lerp(toHand, pan);
    const offset = new Vec3(1.95 - close * 1.24, .61 - close * .35, 2.5 - close * 1.24);
    offset.applyAxisAngle(new Vec3(0, 1, 0), close * (hero.facing - Math.PI / 2));
    const end = look.clone().add(offset);
    stageCamera({ pos: new Vec3(AT.x + 1.57, 1.87, AT.z + 1.01).lerp(end, pan), look, fov: 46 - 4 * pan }, true);
  }

  /** Frames `start` to `end` of the use, 3 steps each, read (and pictured as filmed or at `SHOWN`). */
  async frames(start: number, end: number): Promise<void> {
    const { lab, hero, parts } = this;
    for (let i = start; i < end; i++) {
      if (i === LIFT) {
        if (el('#drink-choice').classList.contains('hidden') || !parts.vessel.visible || !parts.surface.visible) {
          throw new Error('No Drink choice with the full cup');
        }
        this.walk();
      }
      const target = i < LIFT ? this.aim : this.along();
      if (i === HALT) hero.walkTo = null;
      if (i === DRINK && !this.film) await lab.clickOn(el('#drink-choice [data-pick="drink"]'));
      const keys = i === DRINK && this.film ? ['f'] : [];
      await lab.step(3, () => ({ aim: target, keys }));
      if (i >= LIFT && i < DRINK && parts.vessel.visible && parts.surface.visible) {
        this.walked = Math.max(this.walked, hero.pos.distanceTo(this.startPos));
        this.carrying = Math.min(this.carrying, this.hip());
      }
      if (i >= DRINK && parts.vessel.visible) {
        const lips = hero.model.root.getObjectByName('mouth')!.getWorldPosition(new Vec3());
        if (parts.vessel.localToWorld(new Vec3(0, .087, .049)).distanceTo(lips) < .012) this.atLips++;
      }
      if (i >= 70) this.follow(i);
      if (parts.stream.visible) this.stream(i);
      if (this.film || SHOWN.includes(i)) {
        const name = `draw-cup-${String(i).padStart(3, '0')}`;
        pictures.push(await lab.screenNow(name, [], { x: 0, y: 0, width: innerWidth, height: innerHeight }));
      }
    }
  }
}

/** The same walk with empty hands, its hip's flexion pictured beside the carry's, to tell a gait from the pose. */
async function emptyWalk(lab: Lab, pour: Pour, stand: readonly [number, number]): Promise<void> {
  const { hero } = pour;
  await standAt(lab, ...stand, Math.PI);
  await lab.step(6, () => ({ aim: pour.aim }));
  pour.walk();
  let empty = 0;
  for (let i = LIFT; i < DRINK; i++) {
    if (i === HALT) hero.walkTo = null;
    const target = pour.along();
    await lab.step(3, () => ({ aim: target }));
    empty = Math.min(empty, pour.hip());
  }
  if (hero.pos.distanceTo(pour.startPos) < 1) throw new Error('Empty walk did not happen');
  const name = `hip-carry-${Math.round(pour.carrying)}-empty-${Math.round(empty)}`;
  pictures.push(await lab.screen(name));
}

/**
 * The still used by E from Odo's list open: its cup filled, lifted, carried, drunk from and put away. `film`
 * pictures every frame and drinks by F; else Drink is clicked and the walk is made again with empty hands.
 */
export async function workshop(lab: Lab, film: boolean): Promise<void> {
  await lab.press('Escape');
  await lab.step(6);
  await goInto(lab, 'home');
  try {
    await neighbours(lab);
    const parts = stillParts();
    const still = villageObject('homeStill')!;
    await standAt(lab, ...still.stand, Math.PI);
    const aim = new Vec3(AT.x, 1, AT.z);
    await lab.step(6, () => ({ aim }));
    await lab.step(1, () => ({ aim, keys: ['e'] }));
    view(1.57, 1.87, 1.01, 1.12, 46, .45);
    const pour = new Pour(lab, parts, aim, film);
    await pour.frames(0, 18);
    pictures.push(await lab.screen('still-reach'));
    await pour.frames(18, 33);
    pictures.push(await lab.screen('still-pour'));
    if (!parts.stream.visible || parts.valve.rotation.y < 1) {
      throw new Error(`Still failed to pour ${parts.valve.rotation.y} ${G.arena.room}`);
    }
    await pour.frames(33, 72);
    if (pour.lastLevel - pour.firstLevel < .05 || pour.lastLevel > .87) {
      throw new Error('Still missed the rising surface');
    }
    if (parts.stream.visible || parts.valve.rotation.y) throw new Error('Valve did not shut off');
    await pour.frames(72, 178);
    const { vessel, surface } = parts;
    if (pour.walked < 1 || pour.atLips < 12 || vessel.visible || surface.visible
      || !el('#drink-choice').classList.contains('hidden')) {
      const read = [pour.walked, pour.atLips, vessel.visible, surface.visible];
      throw new Error(`Cup carry, sip or release failed ${read}`);
    }
    if (!film) await emptyWalk(lab, pour, still.stand);
    writeHome();
    if (!still.away?.()) throw new Error('Stored still is usable');
  } finally {
    G.player.walkTo = null;
    stageCamera(null, true);
    writeHome();
  }
}

/**
 * A canary for `workshop`: his walk stopped every frame while the cup is his to drink, so it's never carried off
 * (stopped from the start, he never reaches the still and its use fails before the cup).
 */
export const WALK_STOPPED: PartCanary = {
  name: 'Cup carry',
  what: 'his walk stopped every frame he holds the cup',
  plant: (lab) => everyFrame(lab, () => {
    if (!el('#drink-choice').classList.contains('hidden')) G.player.walkTo = null;
  }),
};
