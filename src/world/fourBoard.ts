// A removable cross-shaped tray on the same pedestal as the normal set.
// Keep a single tray per room. Only the pieces and hints move after the first build.
import { LitMaterial, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import { ring } from '../engine/api/shapes/index.ts';
import { square, WIDTH, type FourGame, type Man } from '../chess/four';
import { chessPiece, chessWood } from './chessPieces';
import { lustre, polishPiece } from './chessFinish';
import { box } from './rooms';
import { mergeChildren } from './stillMerge';
import { part } from './decorKit';
import type { ChessTable } from './chessTable';

export const TINTS = ['#d49892', '#92afcc', '#8cbda7', '#cdcdd0'];
const cell = .036, top = .015;
const tones = [0xad5960, 0x57779e, 0x589881, 0xc9ced2];
const lacquer: LitMaterial[] = [];
function enamel(side: number) {
  if (!lacquer[side]) {
    const surface = lustre(tones[side]);
    surface.metalness = .26;
    surface.emissiveIntensity = .18;
    surface.roughness = .82;
    surface.envMapIntensity = .08;
    lacquer[side] = surface;
  }
  return lacquer[side];
}
const gold = new LitMaterial({ color: 0xc3a273, metalness: .36, roughness: 1.2, envMapIntensity: .09 });
const pattern = new Map<string, Node>();
function model(piece: Man) {
  const key = piece.side + piece.kind;
  if (!pattern.has(key)) {
    const node = chessPiece(piece.kind, true, { body: enamel(piece.side), trim: gold });
    polishPiece(node, piece.kind === 'n', enamel(piece.side));
    mergeChildren(node);
    node.scale.setScalar(.82);
    node.rotation.y = Math.PI - piece.side * Math.PI / 2;
    node.traverse(p => { (p as Mesh).castShadow = false; });
    pattern.set(key, node);
  }
  return pattern.get(key)!.clone();
}
export function fourPoint(at: number) {
  return new Vec3((at % WIDTH - 6.5) * cell, top, (Math.floor(at / WIDTH) - 6.5) * cell);
}
function tray(home: boolean) {
  const root = new Node();
  const frame = chessWood(home ? 0x281921 : 0x663021), edge = chessWood(0x251514);
  const ivory = chessWood(home ? 0xe3d5bc : 0xd5bfa1);
  const jade = chessWood(home ? 0x324f54 : 0x30524b);
  const half = cell * 4, end = cell * 7, lip = .015;
  for (const [w,h,y,material] of [[.015,.006,0,edge],[.014,.0015,.006,gold],[.014,.0055,.0075,frame]] as const) {
    box(root, (end + w) * 2, h, (half + w) * 2, 0, y, 0, material);
    for (const sign of [-1,1]) box(root, (half + w) * 2, h, end - half, 0, y, sign * ((half + end) / 2 + w), material);
  }
  for (let y = 0; y < WIDTH; y++) for (let x = 0; x < WIDTH; x++) {
    const at = square(x,y);
    if (at < 0) continue;
    const p = fourPoint(at);
    box(root, cell, .002, cell, p.x, top - .002, p.z, (x + y) % 2 ? jade : ivory);
  }
  for (let side = 0; side < 4; side++) {
    const angle = -side * Math.PI / 2;
    const strip = (x: number, z: number, w: number, d: number, mat: LitMaterial, tilt = 0) => {
      const c = Math.cos(angle), s = Math.sin(angle);
      box(root, w, .001, d, x*c + z*s, .013, z*c - x*s, mat).rotation.y = angle + tilt;
    };
    strip(0, end + .002, half*2, .0015, gold);
    strip(0, end + .012, half*2, .001, gold);
    strip(0, end + .007, .146, .004, enamel(side));
    for (const sign of [-1,1]) {
      strip(sign * (half + .003), (end+half)/2, .0015, end-half, gold);
      strip(sign * (half + .011), (end+half)/2, .001, end-half, gold);
      strip(sign * .108, end + .007, .044, .0012, gold);
      strip(sign * .08, end + .007, .005, .005, gold, Math.PI/4);
      strip(sign * (half + lip/2), end + .006, .008, .008, enamel(side), Math.PI/4);
    }
  }
  mergeChildren(root);
  root.traverse(n => { (n as Mesh).castShadow = false; });
  return root;
}

function build(table: ChessTable) {
  const node = tray(table.venue === 'home');
  node.position.copy(table.board.position);
  node.rotation.y = table.board.rotation.y;
  table.board.parent!.add(node);
  const men = new Map<Man, Node>(), hints: Mesh[] = [];
  const ink = [0xe4bb74, 0xafd1c1, 0xd48274, 0xe7cf9d].map(color =>
    new LitMaterial({ color, emissive: color, emissiveIntensity: .44 }));
  const rings = [.012, .005, .015, .014].map((r,i) => ring(i === 1 ? 0 : r-.0025,r,32).rotateX(-Math.PI/2));
  let last = -1, selected = -2, game: FourGame | undefined, since = 0;
  let carried: Node | undefined, lifting = false;
  function show(g: FourGame, choice: number, now: number, reach?: Reach) {
    if (last !== g.ply || game !== g || selected !== choice) {
      if (last !== g.ply || game !== g) {
        if (carried) carried.userData.moving = false;
        carried = undefined;
        lifting = !!reach;
        since = now;
      }
      last = g.ply;
      game = g;
      selected = choice;
      for (const [p, n] of men) if (!g.board.includes(p)) { node.remove(n); men.delete(p); }
      for (const hint of hints) hint.visible = false;
      let used = 0;
      function mark(at: number, i: number) {
        const h = hints[used++] ?? part(node, rings[i], ink[i]);
        if (hints.length < used) hints.push(h);
        h.visible = true;
        h.geometry = rings[i];
        h.material = ink[i];
        h.castShadow = false;
        h.position.copy(fourPoint(at));
        h.position.y += .0006;
      }
      if (g.last) { mark(g.last.from, 3); mark(g.last.to, 3); }
      if (choice >= 0) {
        mark(choice, 2);
        for (const m of g.legal(choice)) mark(m.to, g.board[m.to] ? 2 : 1);
      }
      g.board.forEach((p, at) => {
        if (!p) return;
        if (!men.has(p)) {
          const n = model(p);
          n.userData.piece = { k: p.kind };
          men.set(p, n);
          node.add(n);
        }
        const n = men.get(p)!;
        n.position.copy(fourPoint(at));
        if (choice === at) n.position.y += .009;
      });
    }
    if (g.last && since >= 0) {
      const m = g.last, p = g.board[m.to];
      if (p) {
        carried = men.get(p)!;
        const pos = carried.position;
        if (lifting) {
          pos.copy(fourPoint(m.from));
          carried.userData.moving = true;
          // A stalled pose must never hold up the next turn.
          if (reach && now - since < 600 && !reach(carried, true)) return;
          lifting = false;
          since = now;
        }
        const t = Math.min(1, (now - since) / 450);
        const u = t * t * (3 - 2 * t);
        pos.copy(fourPoint(m.from)).lerp(fourPoint(m.to), u);
        pos.y += Math.sin(t * Math.PI) * .083;
        if (m.rook !== undefined && m.land !== undefined) {
          const rook = men.get(g.board[m.land]!)!;
          rook.position.copy(fourPoint(m.rook)).lerp(fourPoint(m.land), u);
        }
        if (t === 1) {
          since = -1;
          carried.userData.moving = false;
          carried = undefined;
        }
      }
    }
  }
  return { node, show, table };
}
const trays = new WeakMap<ChessTable, ReturnType<typeof build>>();
let current: ReturnType<typeof build> | undefined;
type Reach = (piece: Node, held: boolean) => boolean;
export function showFour(table?: ChessTable, g?: FourGame, choice = -1, reach?: Reach) {
  if (current && current.table !== table) {
    current.node.visible = false;
    current.table.board.visible = true;
    current = undefined;
  }
  if (!table || !g) return;
  if (!current) {
    current = trays.get(table) ?? build(table);
    trays.set(table, current);
    current.node.visible = true;
    table.board.visible = false;
  }
  current.show(g, choice, performance.now(), reach);
}

export function pickFour(ray: Vec3, far: Vec3) {
  if (!current) return -1;
  const n = current.node;
  n.updateWorldMatrix(true, false);
  n.worldToLocal(ray);
  n.worldToLocal(far);
  const t = (top - ray.y) / (far.y - ray.y);
  if (!(t > 0 && t < 1)) return -1;
  ray.lerp(far, t);
  return square(Math.floor(ray.x/cell + 7), Math.floor(ray.z/cell + 7));
}
