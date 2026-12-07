// The run's minimap's battleground, painted as a place rather than outlines (ui/minimapGpu.ts turns it with the camera):
// its floor in its biome's look (the crypt's flagstones, the Thornwood's moss), what stands on it (the arena's obstacles
// as they stand: a broken prop leaves the list, a rolled column moves), the dais and its rune, the wall as a rampart
// (the crypt's buttressed octagon, the thicket's ring of bushes) and the gates glowing in their colours. The floor is
// painted once a biome and size, the rest once a change to the props (`state.rev`), each into a canvas of its own: the
// backdrop, repainted up to 30 times a second while the camera turns, only draws the last one turned.
import { G } from '../state';
import { BIOMES, type BiomeId } from '../data/biomes';
import { state as props } from '../world/destructible';
import { canvasOf, ctx2d } from '../core/textures';
import { mulberry } from '../util';
import type { Obstacle } from '../types';

/** the canvas painted at this many pixels a pixel of the minimap, as it's turned (as the village's) */
const SHARP = 2;
/** the wall's distance from the middle (m): the crypt's octagon to its corners, the thicket's ring */
const WALL_R = { octagon: 30, circle: 29 } as const;
/** the dais's half side (m) and its rune's radius */
const DAIS_HALF = 5.9;
const RUNE_R = 3.2;
/** the dais's stone, the same on every battleground */
const DAIS = '#77726a';
/** gold: the rune and the gates' rims */
const GOLD = 'rgba(232,192,112,.6)';
/** what stands on the floor, by what a breakable prop breaks into; what doesn't break, by biome */
const PROP_FILL: Record<string, string> = {
  stone: '#9b968c', wood: '#7a5634', sticks: '#8a6a40', shroom: '#c27aa8', ember: '#b0603a',
};
const FIRM_FILL: Record<BiomeId, string> = { crypt: '#aca69a', forest: '#5c412a' };
/** how far out a gate stands past its portal's place (the old minimap's dots) */
const GATE_OUT = 1.08;

/** The canvases painted: the floor, and the floor with all on it, each with the key it was painted for. */
const floor = { key: '', canvas: null as HTMLCanvasElement | null };
const arena = { key: '', canvas: null as HTMLCanvasElement | null };

/** `hex` (#rrggbb) at `k` times its brightness, as css. */
function tone(hex: string, k: number, alpha = 1): string {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift: number): number => Math.min(255, Math.round(((value >> shift) & 255) * k));
  return `rgba(${channel(16)},${channel(8)},${channel(0)},${alpha})`;
}

/** A canvas `px` pixels across, its context in the minimap's own px (`width` of them across), its middle the origin. */
function blank(px: number, width: number): CanvasRenderingContext2D {
  const c = ctx2d(canvasOf(px, px));
  c.scale(px / width, px / width);
  c.translate(width / 2, width / 2);
  return c;
}

/** The wall's outline as a path, `s` px a metre, `out` m past it. */
function wallPath(c: CanvasRenderingContext2D, shape: 'octagon' | 'circle', s: number, out = 0): void {
  c.beginPath();
  if (shape === 'circle') {
    c.arc(0, 0, (WALL_R.circle + out) * s, 0, Math.PI * 2);
    return;
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const r = (WALL_R.octagon + out) * s;
    if (i) c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath();
}

/** The crypt's floor: rows of flagstones of their own lengths, each a shade of its own, grout between. */
function flagstones(c: CanvasRenderingContext2D, colour: string, s: number): void {
  const rng = mulberry(7311);
  const reach = 33;
  const row = 2.3;
  const grout = 0.14;
  c.fillStyle = tone(colour, 0.55);
  c.fillRect(-reach * s, -reach * s, reach * 2 * s, reach * 2 * s);
  for (let z = -reach; z < reach; z += row) {
    for (let x = -reach - rng() * 2; x < reach;) {
      const long = 1.6 + rng() * 1.9;
      c.fillStyle = tone(colour, 0.82 + rng() * 0.32);
      c.fillRect((x + grout) * s, (z + grout) * s, (long - grout * 2) * s, (row - grout * 2) * s);
      x += long;
    }
  }
}

/** The Thornwood's floor: moss in patches of greens and bare earth, a lighter clearing round the dais. */
function moss(c: CanvasRenderingContext2D, colour: string, s: number): void {
  const rng = mulberry(5203);
  const reach = 33;
  c.fillStyle = colour;
  c.fillRect(-reach * s, -reach * s, reach * 2 * s, reach * 2 * s);
  const clearing = c.createRadialGradient(0, 0, 0, 0, 0, 14 * s);
  clearing.addColorStop(0, 'rgba(128,110,72,.35)');
  clearing.addColorStop(1, 'rgba(128,110,72,0)');
  c.fillStyle = clearing;
  c.fillRect(-reach * s, -reach * s, reach * 2 * s, reach * 2 * s);
  const patches = [tone(colour, 0.7), tone(colour, 1.3), '#55652f', '#3d3424', '#2a3a20'];
  for (let i = 0; i < 420; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * reach;
    c.globalAlpha = 0.25 + rng() * 0.35;
    c.fillStyle = patches[Math.floor(rng() * patches.length)];
    c.beginPath();
    c.arc(Math.cos(a) * d * s, Math.sin(a) * d * s, (0.6 + rng() * 2.4) * s, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}

/** The floor of `biome`, `px` pixels across: outside the wall a darker ground, inside it the floor's own, darkening
 *  towards the wall. */
function paintFloor(biome: BiomeId, px: number, width: number, s: number): HTMLCanvasElement {
  const look = BIOMES[biome].minimap;
  const c = blank(px, width);
  c.fillStyle = tone(look.floor, 0.4);
  c.fillRect(-width / 2, -width / 2, width, width);
  c.save();
  wallPath(c, look.wall, s);
  c.clip();
  if (look.ground === 'flagstones') flagstones(c, look.floor, s);
  else moss(c, look.floor, s);
  const r = WALL_R[look.wall] * s;
  const edge = c.createRadialGradient(0, 0, r * 0.72, 0, 0, r);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,.45)');
  c.fillStyle = edge;
  c.fillRect(-r, -r, r * 2, r * 2);
  c.restore();
  return c.canvas;
}

/** The dais: a stone square, a border set in from its edge, a faint gold rune in its middle. */
function dais(c: CanvasRenderingContext2D, s: number): void {
  const half = DAIS_HALF * s;
  c.fillStyle = 'rgba(0,0,0,.55)';
  c.fillRect(-half - 1, -half - 1, half * 2 + 2, half * 2 + 2);
  c.fillStyle = DAIS;
  c.fillRect(-half, -half, half * 2, half * 2);
  c.strokeStyle = tone(DAIS, 1.3);
  c.lineWidth = 0.8;
  c.strokeRect(-half + s, -half + s, half * 2 - 2 * s, half * 2 - 2 * s);
  c.strokeStyle = GOLD;
  c.lineWidth = 1;
  for (const r of [RUNE_R, RUNE_R * 0.66]) {
    c.beginPath();
    c.arc(0, 0, r * s, 0, Math.PI * 2);
    c.stroke();
  }
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    c.moveTo(Math.cos(a) * RUNE_R * 0.66 * s, Math.sin(a) * RUNE_R * 0.66 * s);
    c.lineTo(Math.cos(a) * RUNE_R * s, Math.sin(a) * RUNE_R * s);
  }
  c.stroke();
}

/** What stands on the floor: every circle outlined dark first and filled after, so a prop of several circles (a log)
 *  reads as one shape. */
function obstacles(c: CanvasRenderingContext2D, biome: BiomeId, list: readonly Obstacle[], s: number): void {
  const radius = (o: Obstacle): number => Math.max(0.9, o.r * s);
  c.fillStyle = 'rgba(8,6,4,.85)';
  c.beginPath();
  for (const o of list) {
    c.moveTo(o.x * s + radius(o) + 0.9, o.z * s);
    c.arc(o.x * s, o.z * s, radius(o) + 0.9, 0, Math.PI * 2);
  }
  c.fill();
  for (const o of list) {
    c.fillStyle = o.prop ? PROP_FILL[o.prop.kind] ?? PROP_FILL.stone : FIRM_FILL[biome];
    c.beginPath();
    c.arc(o.x * s, o.z * s, radius(o), 0, Math.PI * 2);
    c.fill();
  }
}

/** The crypt's wall: a rampart along the octagon, a buttress at each corner. */
function rampart(c: CanvasRenderingContext2D, colour: string, s: number): void {
  c.lineJoin = 'miter';
  wallPath(c, 'octagon', s, 0.6);
  c.strokeStyle = 'rgba(0,0,0,.8)';
  c.lineWidth = 2.4 * s;
  c.stroke();
  c.strokeStyle = colour;
  c.lineWidth = 1.5 * s;
  c.stroke();
  wallPath(c, 'octagon', s, -0.1);
  c.strokeStyle = tone(colour, 1.35);
  c.lineWidth = 0.6;
  c.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const r = (WALL_R.octagon + 0.6) * s;
    c.save();
    c.translate(Math.cos(a) * r, Math.sin(a) * r);
    c.rotate(a);
    c.fillStyle = 'rgba(0,0,0,.8)';
    c.fillRect(-1.6 * s, -1.6 * s, 3.2 * s, 3.2 * s);
    c.fillStyle = tone(colour, 0.9);
    c.fillRect(-1.3 * s, -1.3 * s, 2.6 * s, 2.6 * s);
    c.restore();
  }
}

/** The Thornwood's wall: a ring of bushes, dark round their edges. */
function thicket(c: CanvasRenderingContext2D, colour: string, s: number): void {
  const rng = mulberry(9157);
  const bushes = Array.from({ length: 84 }, (_, i) => {
    const a = (i / 84) * Math.PI * 2 + rng() * 0.05;
    const d = WALL_R.circle + 0.6 + rng() * 2.6;
    return { x: Math.cos(a) * d, z: Math.sin(a) * d, r: 1.3 + rng() * 1.3, k: 0.8 + rng() * 0.5 };
  });
  c.fillStyle = 'rgba(4,8,2,.85)';
  c.beginPath();
  for (const b of bushes) {
    c.moveTo((b.x + b.r) * s + 0.8, b.z * s);
    c.arc(b.x * s, b.z * s, b.r * s + 0.8, 0, Math.PI * 2);
  }
  c.fill();
  for (const b of bushes) {
    c.fillStyle = tone(colour, b.k);
    c.beginPath();
    c.arc(b.x * s, b.z * s, b.r * s, 0, Math.PI * 2);
    c.fill();
  }
}

/** A gate: its portal's colour glowing round it, a dark mouth ringed in the colour, a bright core. */
function gate(c: CanvasRenderingContext2D, x: number, z: number, colour: string): void {
  const glow = c.createRadialGradient(x, z, 0, x, z, 11);
  glow.addColorStop(0, tone(colour, 1, 0.55));
  glow.addColorStop(1, tone(colour, 1, 0));
  c.fillStyle = glow;
  c.fillRect(x - 11, z - 11, 22, 22);
  c.fillStyle = 'rgba(6,4,10,.9)';
  c.beginPath();
  c.arc(x, z, 4.6, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = colour;
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(x, z, 3.6, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = tone(colour, 1.6);
  c.beginPath();
  c.arc(x, z, 1.5, 0, Math.PI * 2);
  c.fill();
}

/** The fight's battleground on a minimap `width` px across, painted at `px` pixels across, `s` px a metre: the floor
 *  (kept), what stands on it, the dais, the wall and the gates. */
function paintArena(biome: BiomeId, px: number, width: number, s: number): HTMLCanvasElement {
  const floorKey = `${biome}|${px}`;
  if (floor.key !== floorKey || !floor.canvas) {
    floor.canvas = paintFloor(biome, px, width, s);
    floor.key = floorKey;
  }
  const look = BIOMES[biome].minimap;
  const c = blank(px, width);
  c.drawImage(floor.canvas, -width / 2, -width / 2, width, width);
  dais(c, s);
  obstacles(c, biome, G.arena.obstacles, s);
  if (look.wall === 'circle') thicket(c, look.rampart, s);
  else rampart(c, look.rampart, s);
  for (const portal of G.arena.portals) gate(c, portal.pos.x * s * GATE_OUT, portal.pos.z * s * GATE_OUT, look.portal);
  return c.canvas;
}

/** The fight's battleground drawn on `c`, its middle at the origin and turned as the caller has turned it, on a minimap
 *  `width` px across painted at `side` pixels, `s` px a metre: painted again only for another biome or size, or a
 *  change to the props. */
export function drawArenaOnMinimap(c: CanvasRenderingContext2D, width: number, side: number, s: number): void {
  const biome = G.arena.biome;
  const px = Math.max(1, Math.round(side * SHARP));
  const key = `${biome}|${px}|${props.rev}|${G.arena.portals.length}`;
  if (arena.key !== key || !arena.canvas) {
    arena.canvas = paintArena(biome, px, width, s);
    arena.key = key;
  }
  c.drawImage(arena.canvas, -width / 2, -width / 2, width, width);
}
