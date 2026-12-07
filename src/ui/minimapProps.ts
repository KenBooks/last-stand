// The battlegrounds' props on the run's minimap, each drawn as it looks from above (ui/minimapArena.ts paints them once
// into its canvas): a column's flutes, a sarcophagus and its lid, a fallen shaft, headstones in their rows, a tree's
// crown, a rock's edges, a fire in its ring. Each prop's builder marks one of its circles with its shape
// (`Obstacle.mark`, types.ts); a prop of several circles marks the others `part`. Its colour is its material's, the same
// on every battleground (from the owner: "if we use grey for props, it needs to be consistent between biomes").
import { mulberry } from '../util';
import type { Obstacle, PropMark } from '../types';

/** the props' materials, the same on every battleground */
export const PROP_LOOK = {
  stone: '#a39d92',
  wood: '#86603a',
  bark: '#4e3a26',
  leaf: '#4f7d36',
  /** the wood round the village, a little darker than the groves inside it */
  woodLeaf: '#44702f',
  moss: '#5f8a3a',
  iron: '#2c2a2a',
  fire: '#ffa548',
  spirit: '#8fd8ff',
  glow: '#66e3c4',
  ink: 'rgba(8,6,4,.9)',
  shadow: 'rgba(0,0,0,.55)',
};

/** `hex` (#rrggbb) at `k` times its brightness, as css. */
export function tone(hex: string, k: number, alpha = 1): string {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift: number): number => Math.min(255, Math.round(((value >> shift) & 255) * k));
  return `rgba(${channel(16)},${channel(8)},${channel(0)},${alpha})`;
}

/** A painter of one shape, round the origin in metres, turned along its long side; `px` is a minimap pixel in metres. */
type Painter = (c: CanvasRenderingContext2D, mark: PropMark, o: Obstacle, px: number) => void;

/** Fills the path `trace` draws in `fill`, casting a soft shadow down and right, and outlines it dark. */
function solid(c: CanvasRenderingContext2D, px: number, fill: string, trace: () => void): void {
  c.beginPath();
  trace();
  c.save();
  c.shadowColor = PROP_LOOK.shadow;
  c.shadowBlur = 2;
  c.shadowOffsetX = 1.2;
  c.shadowOffsetY = 1.6;
  c.fillStyle = fill;
  c.fill();
  c.restore();
  c.lineWidth = px * 0.9;
  c.strokeStyle = PROP_LOOK.ink;
  c.stroke();
}

/** A line from (x0, z0) to (x1, z1) in `ink`, `width` m wide. */
function line(c: CanvasRenderingContext2D, ink: string, width: number, x0: number, z0: number, x1: number,
  z1: number): void {
  c.beginPath();
  c.moveTo(x0, z0);
  c.lineTo(x1, z1);
  c.strokeStyle = ink;
  c.lineWidth = width;
  c.stroke();
}

/** A disc round (x, z). */
function disc(c: CanvasRenderingContext2D, x: number, z: number, r: number, fill: string): void {
  c.beginPath();
  c.arc(x, z, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

/** A light's glow round the origin, `r` m out. */
function glow(c: CanvasRenderingContext2D, r: number, colour: string): void {
  const halo = c.createRadialGradient(0, 0, 0, 0, 0, r);
  halo.addColorStop(0, tone(colour, 1, 0.7));
  halo.addColorStop(1, tone(colour, 1, 0));
  c.fillStyle = halo;
  c.fillRect(-r, -r, r * 2, r * 2);
}

/** A ragged round outline (exported for the moss's patches): `points` corners at `r` times 0.78 to 1.12, from `rng`. */
export function ragged(c: CanvasRenderingContext2D, r: number, points: number, rng: () => number): void {
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const d = r * (0.78 + rng() * 0.34);
    if (i) c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    else c.moveTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  c.closePath();
}

/** A seed of its own for a prop, from where it stands. */
function seedAt(o: Obstacle): () => number {
  return mulberry(Math.floor(o.x * 131 + o.z * 977 + 4096));
}

/** The crypt's obelisks at the dais's corners: a pyramid's tip seen from above, lit from the top left. */
const obelisk: Painter = (c, _m, _o, px) => {
  const h = 0.75;
  solid(c, px, PROP_LOOK.stone, () => c.rect(-h, -h, h * 2, h * 2));
  c.beginPath();
  c.moveTo(-h, -h);
  c.lineTo(h, -h);
  c.lineTo(0, 0);
  c.lineTo(-h, h);
  c.closePath();
  c.fillStyle = tone(PROP_LOOK.stone, 1.25);
  c.fill();
  disc(c, 0, 0, 0.16, PROP_LOOK.spirit);
};

/** The Thornwood's standing stones: a rough slab, ivy on it. */
const menhir: Painter = (c, _m, o, px) => {
  const rng = seedAt(o);
  c.save();
  c.scale(1, 0.7);
  solid(c, px, PROP_LOOK.stone, () => ragged(c, 0.95, 9, rng));
  c.restore();
  for (let i = 0; i < 4; i++) disc(c, (rng() - 0.5) * 1.1, (rng() - 0.5) * 0.6, 0.14, PROP_LOOK.moss);
};

/** The crypt's spirit beacons: a stone bowl, its blue flame glowing. */
const beacon: Painter = (c, _m, _o, px) => {
  glow(c, 1.8, PROP_LOOK.spirit);
  solid(c, px, PROP_LOOK.stone, () => c.arc(0, 0, 0.6, 0, Math.PI * 2));
  disc(c, 0, 0, 0.36, PROP_LOOK.iron);
  disc(c, 0, 0, 0.24, PROP_LOOK.spirit);
};

/** The crypt's braziers: a stepped plinth, an iron bowl, its fire. */
const brazier: Painter = (c, _m, _o, px) => {
  glow(c, 2.4, PROP_LOOK.fire);
  solid(c, px, PROP_LOOK.stone, () => c.rect(-1.35, -1.35, 2.7, 2.7));
  c.fillStyle = tone(PROP_LOOK.stone, 1.18);
  c.fillRect(-0.95, -0.95, 1.9, 1.9);
  disc(c, 0, 0, 0.62, PROP_LOOK.iron);
  disc(c, 0, 0, 0.4, PROP_LOOK.fire);
};

/** The Thornwood's bonfires: a ring of stones round the embers, the fire in its middle. */
const bonfire: Painter = (c, _m, o, px) => {
  const rng = seedAt(o);
  glow(c, 2.4, PROP_LOOK.fire);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rng() * 0.3;
    c.save();
    c.translate(Math.cos(a) * 0.78, Math.sin(a) * 0.78);
    solid(c, px, PROP_LOOK.stone, () => c.arc(0, 0, 0.2 + rng() * 0.08, 0, Math.PI * 2));
    c.restore();
  }
  disc(c, 0, 0, 0.55, PROP_LOOK.iron);
  line(c, PROP_LOOK.bark, 0.18, -0.45, -0.2, 0.45, 0.2);
  line(c, PROP_LOOK.bark, 0.18, -0.2, 0.45, 0.2, -0.45);
  disc(c, 0, 0, 0.3, PROP_LOOK.fire);
};

/** The crypt's broken columns: a fluted drum, its broken top lighter. */
const column: Painter = (c, _m, _o, px) => {
  const flutes = 14;
  solid(c, px, PROP_LOOK.stone, () => {
    for (let i = 0; i <= flutes * 2; i++) {
      const a = (i / (flutes * 2)) * Math.PI * 2;
      const d = i % 2 ? 0.74 : 0.86;
      if (i) c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
      else c.moveTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    c.closePath();
  });
  disc(c, -0.08, -0.08, 0.5, tone(PROP_LOOK.stone, 1.22));
};

/** A column's shaft fallen on the floor: a long drum, its flutes along it, its drums' seams across. */
const shaft: Painter = (c, _m, _o, px) => {
  const half = 1.65, side = 0.5;
  solid(c, px, PROP_LOOK.stone, () => c.rect(-half, -side, half * 2, side * 2));
  for (const z of [-0.25, 0, 0.25]) line(c, tone(PROP_LOOK.stone, 0.75), px * 0.6, -half, z, half, z);
  for (const x of [-0.55, 0.55]) line(c, PROP_LOOK.ink, px * 0.7, x, -side, x, side);
  c.fillStyle = tone(PROP_LOOK.stone, 1.2);
  c.fillRect(-half, -side, half * 2, side * 0.45);
};

/** A drum broken off a fallen shaft. */
const drum: Painter = (c, _m, _o, px) => {
  solid(c, px, PROP_LOOK.stone, () => c.rect(-0.45, -0.55, 0.9, 1.1));
  for (const z of [-0.2, 0.2]) line(c, tone(PROP_LOOK.stone, 0.75), px * 0.6, -0.45, z, 0.45, z);
};

/** A sarcophagus: its body, its lid set in from its edge with a carved line along it; the open one's lid pushed
 *  aside, its hollow dark. */
const tomb: Painter = (c, mark, _o, px) => {
  const half = 1.35, side = 0.62;
  solid(c, px, PROP_LOOK.stone, () => c.rect(-half, -side, half * 2, side * 2));
  if (mark.open) {
    c.fillStyle = PROP_LOOK.iron;
    c.fillRect(-half + 0.2, -side + 0.18, half * 2 - 0.4, side * 2 - 0.36);
    c.save();
    c.translate(0.35, 0.3);
    c.rotate(0.45);
    solid(c, px, tone(PROP_LOOK.stone, 1.15), () => c.rect(-half * 0.9, -side * 0.85, half * 1.8, side * 1.7));
    c.restore();
    return;
  }
  c.fillStyle = tone(PROP_LOOK.stone, 1.18);
  c.fillRect(-half + 0.18, -side + 0.16, half * 2 - 0.36, side * 2 - 0.32);
  line(c, tone(PROP_LOOK.stone, 0.7), px * 0.7, -half + 0.45, 0, half - 0.45, 0);
  line(c, tone(PROP_LOOK.stone, 0.7), px * 0.7, half - 0.85, -0.3, half - 0.85, 0.3);
};

/** A headstone: a slab across its row, rounded at its top edge. */
const grave: Painter = (c, mark, _o, px) => {
  const size = mark.size ?? 1;
  const half = 0.42 * size, thick = 0.16 * size;
  solid(c, px, tone(PROP_LOOK.stone, 1.08), () => {
    c.moveTo(-half, thick);
    c.lineTo(-half, -thick * 0.2);
    c.quadraticCurveTo(0, -thick * 2.2, half, -thick * 0.2);
    c.lineTo(half, thick);
    c.closePath();
  });
};

/** A stone cross: its arm across the row, its foot's block under it. */
const cross: Painter = (c, mark, _o, px) => {
  const size = mark.size ?? 1;
  solid(c, px, tone(PROP_LOOK.stone, 1.08), () => {
    c.rect(-0.45 * size, -0.09 * size, 0.9 * size, 0.18 * size);
    c.rect(-0.12 * size, -0.3 * size, 0.24 * size, 0.6 * size);
  });
};

/** A dead tree: its bare limbs spread from the trunk, forking as they go. */
const deadTree: Painter = (c, mark, o, px) => {
  const rng = seedAt(o);
  const reach = mark.size ?? 2;
  c.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng() * 0.6;
    const long = reach * (0.6 + rng() * 0.4);
    const ex = Math.cos(a) * long, ez = Math.sin(a) * long;
    line(c, PROP_LOOK.ink, 0.42, 0, 0, ex, ez);
    line(c, PROP_LOOK.bark, 0.24, 0, 0, ex, ez);
    const fork = a + (rng() < 0.5 ? 0.6 : -0.6);
    const mx = ex * 0.55, mz = ez * 0.55;
    line(c, PROP_LOOK.bark, 0.14, mx, mz, mx + Math.cos(fork) * long * 0.4, mz + Math.sin(fork) * long * 0.4);
  }
  solid(c, px, tone(PROP_LOOK.bark, 1.2), () => c.arc(0, 0, 0.35, 0, Math.PI * 2));
};

/** A tree's crown round the origin, `r` m: a few clumps of leaves over a darker heart, lit from the top left;
 *  `flat`, with no outline and no shadow (a wood of crowns small and close, which those darkened to black). */
export function crown(c: CanvasRenderingContext2D, r: number, px: number, rng: () => number, leaf = PROP_LOOK.leaf,
  flat = false): void {
  const lumps = (): void => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rng() * 0.5;
      const x = Math.cos(a) * r * 0.42;
      const z = Math.sin(a) * r * 0.42;
      const radius = r * (0.5 + rng() * 0.15);
      c.moveTo(x + radius, z);
      c.arc(x, z, radius, 0, Math.PI * 2);
    }
  };
  if (flat) {
    c.beginPath();
    lumps();
    c.fillStyle = tone(leaf, 0.72);
    c.fill();
  } else {
    solid(c, px, tone(leaf, 0.72), lumps);
  }
  for (let i = 0; i < 4; i++) {
    const a = rng() * Math.PI * 2;
    const d = r * 0.3 * rng();
    disc(c, Math.cos(a) * d - r * 0.18, Math.sin(a) * d - r * 0.18, r * (0.28 + rng() * 0.12), tone(leaf, 1.05 + rng() * 0.2));
  }
}

/** The Thornwood's young oaks: their crowns. */
const tree: Painter = (c, mark, o, px) => crown(c, mark.size ?? 2, px, seedAt(o));

/** A stump: its bark round its cut, the cut's rings. */
const stump: Painter = (c, _m, _o, px) => {
  solid(c, px, PROP_LOOK.bark, () => c.arc(0, 0, 0.8, 0, Math.PI * 2));
  disc(c, 0, 0, 0.62, PROP_LOOK.wood);
  c.strokeStyle = tone(PROP_LOOK.wood, 0.7);
  c.lineWidth = px * 0.6;
  for (const r of [0.22, 0.42]) {
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.stroke();
  }
};

/** A fallen log: its bark along it, its cut ends, moss on its top. */
const log: Painter = (c, _m, _o, px) => {
  const half = 2.15, side = 0.5;
  solid(c, px, PROP_LOOK.bark, () => c.rect(-half, -side, half * 2, side * 2));
  for (const z of [-0.22, 0.12]) line(c, tone(PROP_LOOK.bark, 0.7), px * 0.6, -half, z, half, z);
  for (const x of [-half, half]) {
    c.beginPath();
    c.ellipse(x, 0, 0.16, side, 0, 0, Math.PI * 2);
    c.fillStyle = PROP_LOOK.wood;
    c.fill();
  }
  c.fillStyle = tone(PROP_LOOK.moss, 1, 0.85);
  c.fillRect(-0.9, -side, 1.5, side * 0.5);
};

/** A boulder: its rough edge, its top lit. */
const rock: Painter = (c, mark, o, px) => {
  const rng = seedAt(o);
  const r = (mark.size ?? 1) * 0.95;
  solid(c, px, PROP_LOOK.stone, () => ragged(c, r, 8, rng));
  c.save();
  c.translate(-r * 0.18, -r * 0.18);
  c.beginPath();
  ragged(c, r * 0.55, 7, rng);
  c.fillStyle = tone(PROP_LOOK.stone, 1.22);
  c.fill();
  c.restore();
};

/** The Thornwood's glowcaps: a cluster of glowing caps. */
const shroom: Painter = (c, _m, o, px) => {
  const rng = seedAt(o);
  glow(c, 1.8, PROP_LOOK.glow);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rng();
    const d = i ? 0.4 : 0;
    c.save();
    c.translate(Math.cos(a) * d, Math.sin(a) * d);
    solid(c, px, tone(PROP_LOOK.glow, 0.85), () => c.arc(0, 0, 0.26 + rng() * 0.14, 0, Math.PI * 2));
    disc(c, -0.06, -0.06, 0.1, tone(PROP_LOOK.glow, 1.3));
    c.restore();
  }
};

/** A prop with no mark: a stone the size of its circle. */
const plain: Painter = (c, _m, o, px) => {
  solid(c, px, PROP_LOOK.stone, () => c.arc(0, 0, Math.max(o.r, px), 0, Math.PI * 2));
};

const PAINTERS: Record<Exclude<PropMark['shape'], 'part'>, Painter> = {
  beacon, bonfire, brazier, column, cross, deadTree, drum, grave, log, menhir, obelisk, rock, shaft, shroom, stump,
  tomb, tree,
};

/** how much larger than they stand a prop is drawn: at the minimap's 3 px a metre a column's flutes and a
 *  headstone's slab were a pixel or two, pale dots */
const DRAWN_LARGER = 1.45;

/** the order props are painted in: what lies flat first, what stands over it after, trees' crowns last */
const LAYER: Partial<Record<PropMark['shape'], number>> = { tree: 2, deadTree: 2, beacon: 1, bonfire: 1, brazier: 1 };

/** Every prop on `c` (its origin the arena's middle), `s` px a metre: each as it looks from above, turned along its
 *  long side. */
export function drawProps(c: CanvasRenderingContext2D, list: readonly Obstacle[], s: number): void {
  const marked = list.filter((o) => o.mark?.shape !== 'part');
  const layer = (o: Obstacle): number => LAYER[o.mark?.shape ?? 'part'] ?? 0;
  marked.sort((a, b) => layer(a) - layer(b));
  for (const o of marked) {
    const mark = o.mark ?? { shape: 'part' as const };
    const paint = mark.shape === 'part' ? plain : PAINTERS[mark.shape];
    c.save();
    c.translate(o.x * s, o.z * s);
    c.scale(s * DRAWN_LARGER, s * DRAWN_LARGER);
    c.rotate(mark.along ?? 0);
    c.lineJoin = 'round';
    paint(c, mark, o, 1 / (s * DRAWN_LARGER));
    c.restore();
  }
}
