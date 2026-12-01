// Hollis's Circlet (issue #929): the hunt's reward, given from Hollis's own hand and kept after in the house of records,
// lying on a velvet cushion on its stand on the trophy cabinet's middle shelf. A fine gold band as a goldsmith would
// make one: its brow rising to a point over the face, chased with a running scroll between beaded wires along its
// edges, an oval emerald cabochon set in a pronged bezel at the point, a seed pearl either side. Its glow is the
// stone's emissive alone, no light of its own. Its geometries and materials are made once and shared by every circlet
// (the one on its cushion, the one in Hollis's hand: world/scholarRounds.ts).
import * as THREE from 'three';
import type { TrophyDef } from '../../data/houses';
import type { Mats } from '../rooms';
import type { TrophyModel } from '../trophyKit';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { mulberry } from '../../util';

/** the band (m): its inner radius (a head's), its thickness, its height round the back and how far its brow rises over
 *  that at the front, how sharp the brow's point is (a power of the angle's cosine), and the steps round it */
export const BAND = { r: 0.088, thick: 0.0035, high: 0.014, brow: 0.018, point: 6, steps: 96 };
/** the beaded wires along its top and bottom outer edges: their radius, beads round the band, and how proud a bead is */
const WIRE = { r: 0.0017, beads: 140, proud: 0.45, steps: 280, sides: 5 };
/** the stone at the brow (m): its radius across, its height and how far it stands out; the bezel round it; the pearls */
const STONE = { r: 0.0115, tall: 1.3, out: 0.55, at: 0.55 };
const BEZEL = { r: 0.0145, deep: 0.004, prongs: 6 };
const PEARL = { r: 0.0042, angle: 0.32 };
/** its cushion (m): half its width, its seam's height and its top's height at its middle, how far its corners stand
 *  out past a square's (a superellipse's power), its tassels' length, and how far the circlet sinks into its plush */
export const CUSHION = { half: 0.112, seam: 0.016, top: 0.044, corners: 0.6, tassel: 0.03, sink: 0.003 };

/** the band's height at angle `a` round it (0 at the front, its brow) */
const heightAt = (a: number): number => BAND.high + BAND.brow * Math.max(0, Math.cos(a)) ** BAND.point;
/** a point round the band at angle `a` (0 the front, +z), radius `r`, height `y` */
const round = (a: number, r: number, y: number): THREE.Vector3 => new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);

// --- the band ---

/** One face of the band round it: from (r0, y0) to (r1, y1) of its section at each angle (the heights as a share of
 *  the band's height there), its normal `normal` in the section (out, up), its uv's v from `v0` to `v1`. */
function bandFace(r0: number, y0: number, r1: number, y1: number, normal: [number, number], v0: number, v1: number,
  positions: number[], normals: number[], uvs: number[], index: number[]): void {
  const first = positions.length / 3;
  for (let i = 0; i <= BAND.steps; i++) {
    const a = (i / BAND.steps) * Math.PI * 2, h = heightAt(a);
    for (const [r, y, v] of [[r0, y0, v0], [r1, y1, v1]]) {
      const p = round(a, r, y * h);
      positions.push(p.x, p.y, p.z);
      normals.push(Math.sin(a) * normal[0], normal[1], Math.cos(a) * normal[0]);
      uvs.push((i / BAND.steps) * 3, v);
    }
  }
  for (let i = 0; i < BAND.steps; i++) {
    const k = first + i * 2;
    // (wound so each face points the way its normal does: out, up, in or down)
    if (normal[0] > 0 || normal[1] > 0) index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    else index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
}

/** The band: its outer face (engraved: the map's whole height), its top, its inner face and its foot, each its own
 *  normals so its edges read crisp as worked metal's; its foot flat at y 0. */
function bandGeometry(): THREE.BufferGeometry {
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], index: number[] = [];
  const inner = BAND.r, outer = BAND.r + BAND.thick;
  bandFace(outer, 0, outer, 1, [1, 0], 0, 1, positions, normals, uvs, index);
  bandFace(outer, 1, inner, 1, [0, 1], 0.98, 1, positions, normals, uvs, index);
  bandFace(inner, 1, inner, 0, [-1, 0], 0.98, 1, positions, normals, uvs, index);
  bandFace(inner, 0, outer, 0, [0, -1], 0.98, 1, positions, normals, uvs, index);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  return g;
}

/** A beaded wire along the band's outer edge, at its top (`top`) or its foot: a tube whose radius swells into a bead
 *  `WIRE.beads` times round, so it reads as granulation, not a rope. Its foot's wire lies on the band's foot line. */
function wireGeometry(top: boolean): THREE.BufferGeometry {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < WIRE.steps; i++) {
    const a = (i / WIRE.steps) * Math.PI * 2;
    points.push(round(a, BAND.r + BAND.thick + WIRE.r * 0.4, top ? heightAt(a) - WIRE.r * 0.6 : WIRE.r));
  }
  const curve = new THREE.CatmullRomCurve3(points, true);
  const g = new THREE.TubeGeometry(curve, WIRE.steps, WIRE.r, WIRE.sides, true);
  const at = g.attributes.position, mid = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i <= WIRE.steps; i++) {
    const t = i / WIRE.steps;
    curve.getPointAt(t % 1, mid);
    const swell = 1 + WIRE.proud * Math.abs(Math.sin(t * Math.PI * WIRE.beads));
    for (let j = 0; j <= WIRE.sides; j++) {
      const k = i * (WIRE.sides + 1) + j;
      p.fromBufferAttribute(at, k).sub(mid).multiplyScalar(swell).add(mid);
      at.setXYZ(k, p.x, p.y, p.z);
    }
  }
  g.computeVertexNormals();
  return g;
}

/** The band's chasing: a running scroll of curling stems and small leaves between two lines, its cuts dark and their
 *  edges lit as chased gold catches light, on gold that's brighter where it's worn (three repeats round the band). */
function chasingPicture(): THREE.CanvasTexture {
  const w = 512, h = 64, c = canvasOf(w, h), cx = ctx2d(c), rng = mulberry(9291);
  const base = cx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, '#f2d27a'); base.addColorStop(0.5, '#d9a84e'); base.addColorStop(1, '#b8873a');
  cx.fillStyle = base;
  cx.fillRect(0, 0, w, h);
  // (worn bright in patches, as a thing handled is)
  for (let k = 0; k < 14; k++) {
    const x = rng() * w, y = rng() * h, r = 10 + rng() * 26;
    const glow = cx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, 'rgba(255,236,170,0.22)');
    glow.addColorStop(1, 'rgba(255,236,170,0)');
    cx.fillStyle = glow;
    cx.fillRect(0, 0, w, h);
  }
  /** a line cut into the gold: dark in its groove, lit along its lower edge */
  const cut = (draw: () => void, width: number) => {
    cx.save();
    cx.translate(0, 1);
    cx.strokeStyle = 'rgba(255,240,190,0.55)';
    cx.lineWidth = width;
    draw();
    cx.restore();
    cx.strokeStyle = 'rgba(70,40,10,0.85)';
    cx.lineWidth = width;
    draw();
  };
  cx.lineCap = 'round';
  for (const y of [9, h - 9]) {
    cut(() => { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(w, y); cx.stroke(); }, 1.6);
  }
  // (the stem: a wave along the middle, a curl off each crest and trough, a leaf on each curl's way out)
  const wave = (x: number) => h / 2 + Math.sin((x / w) * Math.PI * 8) * 9;
  cut(() => {
    cx.beginPath();
    for (let x = 0; x <= w; x += 2) { if (x === 0) cx.moveTo(x, wave(x)); else cx.lineTo(x, wave(x)); }
    cx.stroke();
  }, 2);
  for (let n = 0; n < 8; n++) {
    const x = ((n + 0.25) / 8) * w, up = n % 2 === 0 ? -1 : 1, y = wave(x);
    cut(() => {
      cx.beginPath();
      for (let t = 0; t <= 1; t += 0.05) {
        const a = t * Math.PI * 1.6, r = 9 * (1 - t * 0.75);
        const px = x + 10 + Math.sin(a) * r, py = y + up * (5 + (1 - Math.cos(a)) * r * 0.6);
        if (t === 0) cx.moveTo(px, py); else cx.lineTo(px, py);
      }
      cx.stroke();
    }, 1.4);
    cut(() => {
      cx.beginPath();
      cx.ellipse(x - 8, y + up * 7, 5, 2.2, up * 0.6, 0, Math.PI * 2);
      cx.stroke();
    }, 1.1);
  }
  const map = textureFromCanvas(c);
  map.wrapS = THREE.RepeatWrapping;
  return map;
}

// --- the stone, its bezel and the pearls ---

/** The stone's bezel: a short collar round it on the band's face, and its prongs leaning in over the stone's edge, as
 *  one geometry facing +z from the band's face. */
function bezelGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // (oval as the stone is)
  const collar = new THREE.CylinderGeometry(BEZEL.r, BEZEL.r * 1.08, BEZEL.deep, 20, 1, true).rotateX(Math.PI / 2);
  parts.push(collar.translate(0, 0, BEZEL.deep / 2).scale(1, STONE.tall, 1));
  parts.push(new THREE.CircleGeometry(BEZEL.r * 1.08, 20).scale(1, STONE.tall, 1));
  for (let i = 0; i < BEZEL.prongs; i++) {
    const a = (i / BEZEL.prongs) * Math.PI * 2 + Math.PI / BEZEL.prongs;
    // (out along +z from the band, leaning in over the stone: toward the bezel's middle once turned to its place)
    const prong = new THREE.ConeGeometry(0.0017, 0.009, 5).rotateX(Math.PI / 2).rotateY(-0.55);
    prong.rotateZ(a).translate(Math.cos(a) * BEZEL.r * 0.96, Math.sin(a) * BEZEL.r * 0.96 * STONE.tall, BEZEL.deep + 0.002);
    parts.push(prong);
  }
  return joined(parts);
}

/** geometries joined into one (their positions and normals; none of these is mapped) */
function joined(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const positions: number[] = [], normals: number[] = [];
  for (const part of parts) {
    const g = part.index ? part.toNonIndexed() : part;
    positions.push(...(g.attributes.position.array as Float32Array));
    normals.push(...(g.attributes.normal.array as Float32Array));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return g;
}

// --- the cushion ---

/** The cushion's surface at a point of a unit sphere (`y` up it, `angle` round it): a square pillow, its corners
 *  standing out, its foot flat where it rests and its top domed, its seam round its middle. */
function cushionPoint(y: number, angle: number): THREE.Vector3 {
  const across = Math.sqrt(Math.max(0, 1 - y * y));
  const square = 1 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))) ** CUSHION.corners;
  const out = CUSHION.half * square * across ** 0.3;
  const high = y >= 0 ? CUSHION.seam + (CUSHION.top - CUSHION.seam) * y ** 0.6 : CUSHION.seam * (1 - (-y) ** 0.25);
  return new THREE.Vector3(Math.cos(angle) * out, high, Math.sin(angle) * out);
}

function cushionGeometry(): THREE.BufferGeometry {
  const rows = 14, cols = 40, positions: number[] = [], index: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const y = 1 - (i / rows) * 2;
    for (let j = 0; j < cols; j++) {
      const p = cushionPoint(y, (j / cols) * Math.PI * 2);
      positions.push(p.x, p.y, p.z);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * cols + j, b = i * cols + ((j + 1) % cols), c = a + cols, d = b + cols;
      // (wound outward: its top's faces up, its foot's down)
      index.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** how high the cushion's top is under the band's foot (m): what the circlet rests on, its plush pressed in by `sink` */
function restOnCushion(): number {
  let top = 0;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 32) {
    // (the cushion's top at the band's radius along this way: found down its rows)
    for (let y = 1; y >= 0; y -= 0.01) {
      const p = cushionPoint(y, a);
      if (Math.hypot(p.x, p.z) >= BAND.r + BAND.thick / 2) { top += p.y; break; }
    }
  }
  return top / 64 - CUSHION.sink;
}

/** A tassel hanging from a cushion's corner: its knot, and its threads in a bell under it (one geometry, its top at 0). */
function tasselGeometry(): THREE.BufferGeometry {
  const knot = new THREE.SphereGeometry(0.005, 8, 6).translate(0, -0.004, 0);
  const bell = new THREE.CylinderGeometry(0.0035, 0.0075, CUSHION.tassel, 10, 1).translate(0, -0.008 - CUSHION.tassel / 2, 0);
  return joined([knot, bell]);
}

// --- made once, shared ---

interface Kit {
  band: THREE.BufferGeometry; wireTop: THREE.BufferGeometry; wireFoot: THREE.BufferGeometry;
  bezel: THREE.BufferGeometry; stone: THREE.BufferGeometry; pearl: THREE.BufferGeometry;
  cushion: THREE.BufferGeometry; tassel: THREE.BufferGeometry;
  chased: THREE.Material; gold: THREE.Material; emerald: THREE.Material; pearlMat: THREE.Material;
  velvet: THREE.Material; thread: THREE.Material;
}
let made: Kit | null = null;

function kit(): Kit {
  if (made) return made;
  const chasing = chasingPicture();
  made = {
    band: bandGeometry(), wireTop: wireGeometry(true), wireFoot: wireGeometry(false),
    bezel: bezelGeometry(),
    stone: new THREE.SphereGeometry(STONE.r, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2)
      .scale(1, STONE.tall, STONE.out),
    pearl: new THREE.SphereGeometry(PEARL.r, 12, 8),
    cushion: cushionGeometry(), tassel: tasselGeometry(),
    chased: new THREE.MeshStandardMaterial({ color: 0xffffff, map: chasing, metalness: 0.9, roughness: 0.42 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xe0b45c, metalness: 0.95, roughness: 0.36 }),
    emerald: new THREE.MeshStandardMaterial({ color: 0x1d9a55, metalness: 0.05, roughness: 0.08, emissive: 0x0b5a2c, emissiveIntensity: 0.45 }),
    pearlMat: new THREE.MeshStandardMaterial({ color: 0xf2ece0, metalness: 0.1, roughness: 0.3 }),
    velvet: new THREE.MeshStandardMaterial({ color: 0x5e0f1c, roughness: 0.95 }),
    thread: new THREE.MeshStandardMaterial({ color: 0xc89a3c, metalness: 0.4, roughness: 0.6 }),
  };
  return made;
}

/** The circlet, its band's foot at y 0 round +y, its brow and stone toward +z. */
export function buildCirclet(): THREE.Group {
  const k = kit(), g = new THREE.Group();
  g.name = 'circlet';
  g.add(new THREE.Mesh(k.band, k.chased), new THREE.Mesh(k.wireTop, k.gold), new THREE.Mesh(k.wireFoot, k.gold));
  // (the stone at the brow, its middle `STONE.at` up the band's height there, standing out of its bezel)
  const browY = heightAt(0) * STONE.at, face = BAND.r + BAND.thick;
  const bezel = new THREE.Mesh(k.bezel, k.gold);
  bezel.position.set(0, browY, face);
  const stone = new THREE.Mesh(k.stone, k.emerald);
  stone.position.set(0, browY, face + BEZEL.deep * 0.5);
  g.add(bezel, stone);
  for (const side of [-1, 1]) {
    const a = side * PEARL.angle, pearl = new THREE.Mesh(k.pearl, k.pearlMat);
    pearl.position.copy(round(a, face + PEARL.r * 0.6, heightAt(a) * 0.5));
    g.add(pearl);
  }
  // (shown and hidden by the hunt: never baked or merged with what stands still round it, as a hero whose hunt is done
  // boots with it shown, and the room's merge kept a copy of it drawn over it for good)
  g.traverse((m) => { m.castShadow = m instanceof THREE.Mesh; m.userData.noBake = true; m.userData.noMerge = true; });
  return g;
}

/** The circlet lying on its velvet cushion, a tassel hanging from each corner: the cushion's foot at y 0. */
export function buildDisplay(): THREE.Group {
  const k = kit(), g = new THREE.Group();
  const cushion = new THREE.Mesh(k.cushion, k.velvet);
  cushion.receiveShadow = cushion.castShadow = true;
  g.add(cushion);
  for (let i = 0; i < 4; i++) {
    const corner = cushionPoint(0, Math.PI / 4 + (i * Math.PI) / 2);
    const tassel = new THREE.Mesh(k.tassel, k.thread);
    tassel.position.copy(corner);
    g.add(tassel);
  }
  const circlet = buildCirclet();
  circlet.position.y = restOnCushion();
  g.add(circlet);
  g.traverse((m) => { m.userData.noBake = true; m.userData.noMerge = true; });
  return g;
}

/** the circlet as a trophy model (world/houses/records.ts globs every file here for `model`) */
export const model: TrophyModel = (g: THREE.Group, _def: TrophyDef, _M: Mats) => {
  g.add(buildCirclet());
};

/** the circlet on its cushion as placed (one: the house of records' cabinet middle shelf), refreshed from the game */
let placed: THREE.Group | null = null;

/** the circlet on its cushion set on its stand in `frame` (world/houses/records.ts, beside its trophy cabinet), the
 *  cushion's foot at `y` */
export function placeCirclet(frame: THREE.Group, x: number, y: number, z: number): void {
  placed?.parent?.remove(placed);
  placed = buildDisplay();
  placed.name = 'hollis-circlet';
  // (merged within itself as a trophy is, `keepApart(.., true)` in world/rooms.ts: its cabinet's wall is merged within
  // itself, and that merge took the circlet into the wall's mesh, drawn whether the hunt was done or not)
  placed.userData.mergeWithin = true;
  placed.position.set(x, y, z);
  frame.add(placed);
  placed.visible = false;
}

/** show it only while `shows` (the hunt done: the game passes its own) */
export function refreshCirclet(shows: boolean): void {
  if (placed) placed.visible = shows;
}

/** shown for the room's warm-up's draw, so its pipelines are made with the room's (the next refresh hides it again) */
export function showCircletForWarmUp(): void {
  if (placed) placed.visible = true;
}
