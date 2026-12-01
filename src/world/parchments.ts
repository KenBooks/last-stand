// The hunt's pages in the world (issue #929): one small lost parchment at each of the
// quest's spots, glowing faintly gold so a page reads at a glance, and nothing where the
// hunt shows none. Outdoor pages join the village's group, room pages their room's: each
// is refreshed (shown only while its hero's hunt shows it) from the game, never here.
// A page is old parchment as it would lie dropped: a sheet cockled and curled up at its ends, or half rolled back on
// itself and tied with a ribbon, some sealed in wax, its paper aged unevenly and written faintly. Its lowest point
// rests on what it lies on (the group's origin is that surface), and three shapes, their two materials' pictures and
// the glow's are made once and shared by all ten (`lab quest` holds each page to its surface).
import * as THREE from 'three';
import { PARCHMENTS, type ParchmentSpot } from '../data/quests/hollis';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { mulberry } from '../util';
import { parchment } from './rooms';

const GOLD = 0xffc85a;
/** a sheet's size (m): across x, along z */
const SHEET = { w: 0.3, d: 0.22 };
/** how far over its surface a page's lowest point is lifted (m): touching, and clear of its depth */
const LIFT = 0.0015;
/** how far over its place's floor a page looks down for what it lies on (m): over a curb or a rug, under a table */
const REACH = 0.3;

/** the three shapes a page lies in, dealt round the spots by their order */
type Shape = 'sealed' | 'rolled' | 'curled';
const SHAPES: readonly Shape[] = ['sealed', 'rolled', 'curled'];

/** every page's group, by spot id (outdoors and in rooms alike: refreshed together) */
const pages = new Map<string, THREE.Group>();

// --- the paper ------------------------------------------------------------------------------------------------------

/** Old parchment: the rooms' paper ground, blotched and stained, its edges browned, written in faded lines. */
function paperPicture(): THREE.CanvasTexture {
  const w = 256, h = 192, c = canvasOf(w, h), cx = ctx2d(c), rng = mulberry(929);
  parchment(cx, w, h, 929);
  // (aged unevenly: broad soft blotches, a few darker water stains with rings)
  for (let k = 0; k < 9; k++) {
    const x = rng() * w, y = rng() * h, r = 20 + rng() * 50;
    const g = cx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rng() < 0.5;
    g.addColorStop(0, dark ? 'rgba(120,80,40,0.16)' : 'rgba(250,236,200,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g;
    cx.fillRect(0, 0, w, h);
  }
  for (let k = 0; k < 2; k++) {
    const x = rng() * w, y = rng() * h, r = 10 + rng() * 14;
    cx.strokeStyle = 'rgba(110,70,30,0.22)';
    cx.lineWidth = 1.5;
    cx.beginPath();
    cx.arc(x, y, r, 0, Math.PI * 2);
    cx.stroke();
  }
  // (its edges browned and worn, darker than the rooms' paper)
  const edge = cx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.62);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(90,55,25,0.55)');
  cx.fillStyle = edge;
  cx.fillRect(0, 0, w, h);
  // (a heading, then lines of faded writing: words a stroke of uneven length, ragged at each line's end)
  // (the heading's words in a larger hand: each a run of letters, tall and short, not one bar)
  for (let x = 70; x < w - 70;) {
    const word = 10 + rng() * 18;
    for (let lx = x; lx < x + word; lx += 2.2) {
      const tall = rng() < 0.25 ? 7 : 4;
      cx.fillStyle = `rgba(60,35,20,${0.3 + rng() * 0.2})`;
      cx.fillRect(lx, 30 - tall, 1.4, tall);
    }
    x += word + 8;
  }
  for (let y = 46; y < h - 22; y += 11) {
    const end = w - 24 - rng() * (y > h - 50 ? 110 : 30);
    for (let x = 24; x < end;) {
      const word = 4 + rng() * 18;
      cx.fillStyle = `rgba(55,32,18,${0.22 + rng() * 0.2})`;
      cx.fillRect(x, y + (rng() - 0.5) * 1.2, Math.min(word, end - x), 1.6 + rng() * 0.8);
      x += word + 3 + rng() * 3;
    }
  }
  return textureFromCanvas(c);
}

/** A soft round of light, white at its middle and gone at its rim: the glow on the floor and the shaft's. */
function softPicture(tall: boolean): THREE.CanvasTexture {
  const w = 64, h = tall ? 128 : 64, c = canvasOf(w, h), cx = ctx2d(c);
  const image = cx.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w * 2 - 1, v = (j + 0.5) / h;
      // (the floor's: a round falling off from the middle; the shaft's: brightest at its foot, faded up and to its sides)
      const a = tall ? Math.max(0, 1 - u * u) * v * v : Math.max(0, 1 - Math.hypot(u, v * 2 - 1)) ** 2;
      const k = (j * w + i) * 4;
      image.data[k] = image.data[k + 1] = image.data[k + 2] = Math.round(255 * a);
      image.data[k + 3] = 255;
    }
  }
  cx.putImageData(image, 0, 0);
  return textureFromCanvas(c);
}

// --- the shapes -----------------------------------------------------------------------------------------------------

/** A sheet lying in x and z: cockled, its two short ends curled up, one corner turned up more; its lowest point at 0. */
function curledSheet(corner: number, seed: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(SHEET.w, SHEET.d, 10, 8).rotateX(-Math.PI / 2);
  const at = g.attributes.position, rng = mulberry(seed);
  const ripple = [rng() * 6, rng() * 6];
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i) / (SHEET.w / 2), z = at.getZ(i) / (SHEET.d / 2);
    // (curled up at the short ends as dried parchment does, a little along the long edges, cockled across)
    let y = 0.014 * Math.abs(x) ** 3 + 0.004 * z * z;
    y += 0.0015 * Math.sin(x * 5 + ripple[0]) * Math.sin(z * 4 + ripple[1]);
    // (one corner turned up)
    const c = Math.max(0, (x * Math.sign(corner) + z) / 2 - 0.55);
    y += 0.09 * c * c;
    at.setY(i, y);
  }
  return grounded(g);
}

/** A sheet half rolled back on itself: lying flat from one end, the rest wound up in a loose roll over its other end. */
function rolledSheet(): { sheet: THREE.BufferGeometry; roll: { x: number; r: number } } {
  const flat = 0.15, wound = 0.17, r0 = 0.02, along = 6, round = 18, across = 6;
  const positions: number[] = [], uvs: number[] = [], index: number[] = [];
  const length = flat + wound, x0 = -0.11, xEnd = x0 + flat;
  const rows = along + round;
  for (let a = 0; a <= rows; a++) {
    // (s along the paper: the flat part, then round the roll's middle at (xEnd, r0), its radius closing as it winds)
    const s = a <= along ? (a / along) * flat : flat + ((a - along) / round) * wound;
    let x: number, y: number;
    if (s <= flat) {
      x = x0 + s;
      y = 0.0004 * (1 - Math.cos(s * 40));
    } else {
      const t = s - flat, r = r0 - t * 0.022, angle = t / ((r0 + r) / 2);
      x = xEnd + r * Math.sin(angle);
      y = r0 - r * Math.cos(angle);
    }
    for (let b = 0; b <= across; b++) {
      const z = (b / across - 0.5) * SHEET.d;
      positions.push(x, y, z);
      uvs.push(s / length, b / across);
    }
  }
  const row = across + 1;
  for (let a = 0; a < rows; a++) {
    for (let b = 0; b < across; b++) {
      const k = a * row + b;
      index.push(k, k + 1, k + row, k + 1, k + row + 1, k + row);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return { sheet: grounded(g), roll: { x: xEnd, r: r0 } };
}

/** `g` moved up or down so its lowest point is at 0. */
function grounded(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.computeBoundingBox();
  g.translate(0, -g.boundingBox!.min.y, 0);
  g.computeVertexNormals();
  return g;
}

/** A wax seal: a squat disc, its rim run out unevenly as dripped wax does; its foot at 0. */
function sealGeometry(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.018, 0.021, 0.005, 14, 1);
  const at = g.attributes.position, rng = mulberry(31);
  const spread = Array.from({ length: 14 }, () => 1 + rng() * 0.3);
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), z = at.getZ(i), r = Math.hypot(x, z);
    if (r < 1e-4) continue;
    const side = Math.round(((Math.atan2(z, x) / (Math.PI * 2) + 1) % 1) * 14) % 14;
    at.setXYZ(i, x * spread[side], at.getY(i), z * spread[side]);
  }
  return grounded(g);
}

/** The shapes and materials every page shares, made as the first page is. */
interface Kit {
  sheets: Record<Shape, THREE.BufferGeometry>;
  roll: { x: number; r: number };
  seal: THREE.BufferGeometry;
  ribbon: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
  shaft: THREE.BufferGeometry;
  paper: THREE.Material;
  wax: THREE.Material;
  cloth: THREE.Material;
  floorGlow: THREE.Material;
  shaftGlow: THREE.Material;
}
let made: Kit | null = null;

function kit(): Kit {
  if (made) return made;
  const rolled = rolledSheet();
  // (the ribbon round the roll's middle, an open band a hair over its paper, across z)
  const ribbon = new THREE.CylinderGeometry(rolled.roll.r + 0.0015, rolled.roll.r + 0.0015, 0.014, 14, 1, true)
    .rotateX(Math.PI / 2).translate(rolled.roll.x, rolled.roll.r, 0.02);
  const shaft = new THREE.PlaneGeometry(0.24, 1.4).translate(0, 0.7, 0);
  const crossed = shaft.clone().rotateY(Math.PI / 2);
  const paperMap = paperPicture();
  const soft = softPicture(false), tall = softPicture(true);
  const glowLook = { color: GOLD, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide };
  made = {
    sheets: { sealed: curledSheet(1, 7), rolled: rolled.sheet, curled: curledSheet(-1, 11) },
    roll: rolled.roll,
    seal: sealGeometry(),
    ribbon,
    glow: new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2),
    shaft: joinPlanes(shaft, crossed),
    paper: new THREE.MeshStandardMaterial({
      color: 0xffffff, map: paperMap, roughness: 0.92, side: THREE.DoubleSide,
      emissive: GOLD, emissiveMap: paperMap, emissiveIntensity: 0.12,
    }),
    wax: new THREE.MeshStandardMaterial({ color: 0x7a1414, roughness: 0.45 }),
    cloth: new THREE.MeshStandardMaterial({ color: 0x5a1a22, roughness: 0.8, side: THREE.DoubleSide }),
    floorGlow: new THREE.MeshBasicMaterial({ ...glowLook, map: soft, opacity: 0.22 }),
    shaftGlow: new THREE.MeshBasicMaterial({ ...glowLook, map: tall, opacity: 0.14 }),
  };
  return made;
}

/** two planes as one geometry (the shaft's crossed pair: one draw) */
function joinPlanes(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const count = a.attributes.position.count;
  for (const name of ['position', 'normal', 'uv']) {
    const first = a.attributes[name].array as Float32Array, second = b.attributes[name].array as Float32Array;
    const both = new Float32Array(first.length + second.length);
    both.set(first);
    both.set(second, first.length);
    g.setAttribute(name, new THREE.BufferAttribute(both, a.attributes[name].itemSize));
  }
  const ia = [...a.index!.array], ib = [...b.index!.array].map((k) => k + count);
  g.setIndex([...ia, ...ib]);
  return g;
}

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, name: string): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.name = name;
  return m;
}

/** where the seal is pressed onto its sheet (x, z): near its lower edge, where it lies flat */
const SEAL_AT: [number, number] = [0.02, 0.045];

/** the highest point of `g` within `r` of (x, z): what something set down there rests on */
function topOf(g: THREE.BufferGeometry, [x, z]: [number, number], r: number): number {
  const at = g.attributes.position;
  let top = 0;
  for (let i = 0; i < at.count; i++) {
    if (Math.hypot(at.getX(i) - x, at.getZ(i) - z) <= r) top = Math.max(top, at.getY(i));
  }
  return top;
}

/** A page of `shape`, its lowest point on the group's origin. */
function pageMesh(shape: Shape): THREE.Group {
  const k = kit(), g = new THREE.Group();
  const sheet = mesh(k.sheets[shape], k.paper, 'parchment-sheet');
  sheet.position.y = LIFT;
  sheet.receiveShadow = true;
  g.add(sheet);
  if (shape === 'sealed') {
    const seal = mesh(k.seal, k.wax, 'parchment-seal');
    seal.position.set(SEAL_AT[0], LIFT + topOf(k.sheets.sealed, SEAL_AT, 0.021), SEAL_AT[1]);
    g.add(seal);
  }
  if (shape === 'rolled') {
    // (round the roll, its foot under the roll's on the surface)
    const ribbon = mesh(k.ribbon, k.cloth, 'parchment-ribbon');
    ribbon.position.y = LIFT;
    g.add(ribbon);
  }
  const glow = mesh(k.glow, k.floorGlow, 'parchment-glow');
  glow.position.y = 0.004;
  g.add(glow);
  g.add(mesh(k.shaft, k.shaftGlow, 'parchment-glow'));
  // (shown and hidden by the hunt: never baked into the still shadows nor merged with what stands still round it, as
  // a hero mid-hunt boots with it shown and a merge would keep a copy of it there for good)
  g.traverse((m) => { m.userData.noBake = true; m.userData.noMerge = true; });
  return g;
}

// --- set down ------------------------------------------------------------------------------------------------------

/** Whether `object` is something a page can lie on: a plain solid mesh, not the grass, a tree or a page. */
function isGround(object: THREE.Object3D): object is THREE.Mesh {
  const mesh = object as THREE.Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
  if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh || Array.isArray(mesh.material)) return false;
  if (mesh.userData.grass || mesh.userData.tree || mesh.name.startsWith('parchment')) return false;
  const material = mesh.material as THREE.Material;
  return !material.transparent && material.depthWrite;
}

/** Each page in `pages` set down on what's under its sheet in `place` (the paving, a road, a room's floor or rug):
 *  its lowest point on the highest of what's under its corners and middle, as a dropped sheet comes to rest on the
 *  tops of what it falls on. Its spots are clear of steps and edges (`lab quest` holds what's under each level).
 *  Rays go only at what lies low under a page (a mesh whose box stands no higher than `REACH` over the place's floor
 *  and spans the page): at every mesh of the village, 35 rays took 60 ms. */
function dropOnto(pageGroups: THREE.Group[], place: THREE.Object3D): void {
  place.updateWorldMatrix(true, true);
  const floor = place.getWorldPosition(new THREE.Vector3()).y;
  const lows: { mesh: THREE.Mesh; box: THREE.Box3 }[] = [];
  place.traverse((o) => {
    if (!isGround(o)) return;
    const box = new THREE.Box3().setFromObject(o);
    if (box.max.y <= floor + REACH) lows.push({ mesh: o, box });
  });
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), from = new THREE.Vector3();
  for (const page of pageGroups) {
    const sheet = page.getObjectByName('parchment-sheet') as THREE.Mesh;
    sheet.geometry.computeBoundingBox();
    const box = sheet.geometry.boundingBox!;
    page.position.y = 0;
    page.updateWorldMatrix(true, true);
    const covers = new THREE.Box3().setFromObject(sheet);
    const grounds = lows.filter((l) => l.box.min.x <= covers.max.x && l.box.max.x >= covers.min.x
      && l.box.min.z <= covers.max.z && l.box.max.z >= covers.min.z).map((l) => l.mesh);
    let top = -Infinity;
    for (const [u, v] of [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]]) {
      from.set(THREE.MathUtils.lerp(box.min.x, box.max.x, u), 0, THREE.MathUtils.lerp(box.min.z, box.max.z, v));
      from.applyMatrix4(sheet.matrixWorld).setY(floor + REACH + 0.01);
      ray.set(from, down);
      const hit = ray.intersectObjects(grounds, false)[0];
      if (hit) top = Math.max(top, hit.point.y);
    }
    // (in the place's frame: the village's and a room's groups stand level)
    if (top > -Infinity) page.position.y = top - floor;
  }
}

const outdoor = (s: ParchmentSpot): boolean => !s.room;
const shapeOf = (s: ParchmentSpot): Shape => SHAPES[PARCHMENTS.indexOf(s) % SHAPES.length];

/** the village's pages, into its group (world/village.ts, one line at its build's end) */
export function buildVillageParchments(scene: THREE.Group): void {
  for (const s of PARCHMENTS.filter(outdoor)) {
    const g = pageMesh(shapeOf(s));
    g.name = `parchment-${s.id}`;
    g.position.set(s.at[0], 0, s.at[1]);
    g.rotation.y = (s.at[0] * 1.7 + s.at[1]) % (Math.PI * 2);
    g.visible = false;
    scene.add(g);
    pages.set(s.id, g);
  }
  dropOnto(PARCHMENTS.filter(outdoor).map((s) => pages.get(s.id)!), scene);
}

/** a room's page, into its group (each room's build, one line where it dresses its shelves) */
export function buildRoomParchment(group: THREE.Group, id: string, x: number, z: number): void {
  const s = PARCHMENTS.find((p) => p.id === id);
  if (!s) return;
  const g = pageMesh(shapeOf(s));
  g.name = `parchment-${s.id}`;
  g.position.set(x, 0, z);
  g.rotation.y = (x * 2.3 - z) % (Math.PI * 2);
  g.visible = false;
  group.add(g);
  pages.set(id, g);
  dropOnto([g], group);
}

/** show only what `shows` names (the game passes its hunt's own: unstarted or taken pages stay hidden) */
export function refreshParchments(shows: (id: string) => boolean): void {
  for (const [id, g] of pages) g.visible = shows(id);
}
