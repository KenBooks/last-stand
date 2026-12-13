// What of a house's room thins, and how: each wall of its shell and what stands against it fades to a ghost of itself
// while the camera stands past it in the close views, and everything else of the room (its furniture) opens round the
// hero where it hides him. Both are blended, never a pattern of dropped pixels (from Victor's review of #1076: "I
// should not be able to see inside the wall", "it should fade to semi transparent", "and player should be visible at
// all times", "but no dots on high"; thinned as the village's props are, `prop`, they stood in dots, and a wall nearer
// than him thinned whole with no one behind it, "why is it thinning, there is no player there").
import { BackSide, Material, Mesh, Node, Vec4 } from '../engine/api/index.ts';
import { lookOf, rustLook } from '../engine/custom';
import { holeNow, seeThrough, seeValue, type SeeThrough } from '../core/seeThrough';

/** how much of a wall a ghost of it drops, eased in as the camera passes it (a share: the rest of it stays, blended) */
export const WALL_GHOST = 0.65;
/** how long a ghost takes to come in or go (s) */
const GHOST_FADE = 0.4;
/** a kind's `k.w` thinning all of it wherever it stands (`GONE_REACH` in engine/seeKinds.ts: under -100) */
const EVERYWHERE = -1000;
/** how far short of him the hole round him ends (m): the props' own (`PROP_K` in core/seeThrough.ts) */
const HOLE_SHORT = 0.25;

/** what each ghost's material is a copy of (not in its `userData`, which a clone copies as JSON) */
const COPIED = new WeakMap<Material, Material>();

/** The material `material` is a ghost's copy of, or itself: what counts a room's materials counts the plaster as
 *  one (`lab houses`). */
export function ghostOf(material: Material): Material {
  return COPIED.get(material) ?? material;
}

/** One kind of a room's: a wall's (with what stands against it), or what stands free in it. */
export class RoomGhost {
  readonly kind: SeeThrough;
  /** how far it's a ghost (0..1, at an even pace over `GHOST_FADE`, eased at its ends), and where it's going */
  share = 0;
  toward = 0;
  private readonly own = new Map<Material, Material>();

  constructor() {
    const built = seeValue('built');
    this.kind = {
      focus: built.focus, k: { value: new Vec4() }, minY: built.minY, across: built.across,
      whole: { value: 0 }, ramp: { value: 0.5 }, blended: true,
    };
  }

  /** The kind's numbers for this frame: a ghost all over while it's one, else the hole round him alone. */
  ease(dt: number): void {
    const step = dt / GHOST_FADE;
    this.share += Math.max(-step, Math.min(step, this.toward - this.share));
    const eased = this.share * this.share * (3 - 2 * this.share);
    // (a ghost writes no depth: the engine draws what blends the farthest first by each record's sphere, and a wall's
    // ghost, its sphere as wide as the room, came before the furniture past it, blended too, which its depth hid: the
    // living room's hearth and rug were gone through the wall between the rooms, from Victor's review of #1076,
    // "second room - fireplace gone when looking through the wall"; `lab houses`' look through it)
    for (const made of this.own.values()) made.depthWrite = eased <= 0;
    if (eased > 0) {
      // (no hole while it's a ghost: one reaching past him would open the far wall round him too)
      this.kind.k.value.set(0, 0, 0, EVERYWHERE);
      this.kind.whole.value = WALL_GHOST * eased;
      return;
    }
    const hole = holeNow().k;
    this.kind.k.value.set(hole.x, hole.y, hole.z, HOLE_SHORT);
    this.kind.whole.value = 0;
  }

  /** Every mesh under `node` drawn in copies of its materials of this kind, but those `kept` (a floor, a rug), what
   *  blends already, what thins by a kind of its own (the loft's) and what's drawn by its back faces (a chest's lid's
   *  lining, seen from within: drawn solid, its copy asked for a pipeline no walk ahead makes, culling its front
   *  faces, two made in play going into the Homestead from above, `lab houses`). */
  take(node: Node, kept: ReadonlySet<Material>): void {
    const copy = (m: Material): Material => {
      if (kept.has(m) || m.transparent || 'seeThrough' in m || m.side === BackSide) return m;
      let made = this.own.get(m);
      if (!made) {
        // (marked blended by the kind it's made as, then given this one's numbers: one object a kind, as the engine
        // counts them, `SeeKinds.kindOf`)
        made = seeThrough(m.clone(), 'built');
        // The engine stores looks outside the material. Without this the table's sea freezes in the room.
        const look = lookOf(m);
        if (look) rustLook(made, look);
        COPIED.set(made, m);
        Object.defineProperty(made, 'seeThrough', { value: this.kind, configurable: true });
        this.own.set(m, made);
      }
      return made;
    };
    node.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(copy) : copy(mesh.material);
    });
  }
}

/** A room's ghosts: one a side of its shell (back, front, west, east, ceiling) and one for what stands free. */
export interface RoomGhosts { sides: RoomGhost[]; free: RoomGhost }

/** the kinds, a set a place in a house's scene (0: a room alone or the inner one, 1: the one in front of it), shared
 *  by every house's room in that place, as one is shown at a time: the engine holds 64 kinds at most, the village
 *  26 of them (at 32, the rooms' walls given none stood whole) */
const SETS = new Map<number, RoomGhosts>();

/** The ghosts of a room in place `slot` of its house's scene (see `SETS`). */
export function roomGhosts(slot: number, sides: number): RoomGhosts {
  let set = SETS.get(slot);
  if (!set) SETS.set(slot, set = { sides: [], free: new RoomGhost() });
  // (a room may add sides past the shell's five: the Homestead's eaves)
  while (set.sides.length < sides) set.sides.push(new RoomGhost());
  return set;
}
