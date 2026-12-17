// Cross-shaped marquetry. Each edge has an eight-file rail and two shorter
// returns carrying the outer coordinates, all read from the adjacent chair.
import { CanvasTexture, LitMaterial, Mesh, Node, SRGBColorSpace } from '../engine/api/index.ts';
import { canvasOf, ctx2d } from '../core/textures';
import { BOARD, footShadow, mouldingOf, veneer } from './chessTable';
import { chessWood, Facets } from './chessPieces';
import { part } from './decorKit';
import { mergeChildren } from './stillMerge';
import { square, WIDTH, type Man } from '../chess/four';

export const cell = .036, top = BOARD.thick + BOARD.inlay;
const end = 7 * cell, half = 4 * cell;
const band = .0032, flat = .01715;
const inset = .012;
const colours = ['#b95044', '#6086bf', '#54a386', '#d4d8da'];
let lettering: LitMaterial | undefined;

// A single cut-out atlas leaves real wood showing between the brass marks.
// Each row is one chair's edge, with the three outlying files on either end.
function atlas() {
  if (lettering) return lettering;
  const c = canvasOf(1536, 512), g = ctx2d(c);
  const gold = g.createLinearGradient(0, 0, 1536, 0);
  for (let k = 0; k <= 16; k++) gold.addColorStop(k / 16, k % 2 ? '#e4af65' : '#fff2c2');
  g.font = 'bold 30px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let side = 0; side < 4; side++) {
    g.save();
    g.translate(0, 64 + 128 * side);
    for (let i = 0; i < 14; i++) {
      const index = side === 1 || side === 2 ? 13 - i : i;
      const x = 96 * i + 48;
      g.fillStyle = gold;
      g.fillText(side % 2 ? String(index + 1) : 'abcdefghijklmn'[index], x, 1);
      for (const s of [-1, 1]) {
        g.fillRect(x + s * 33 - 7, -1, 14, 2);
        g.beginPath();
        g.arc(x + s * 22, 0, 2, 0, Math.PI * 2);
        g.fill();
      }
    }
    // Eight-point compass rose with a faceted stone keyed to the army.
    g.translate(1440, 0);
    for (let k = 0; k < 8; k++) {
      g.rotate(Math.PI / 4);
      const length = k % 2 ? 56 : 40;
      g.fillStyle = '#edc885';
      g.fill(new Path2D('M-12 -13L0 -' + length + 'V0Z'));
      g.fillStyle = '#936032';
      g.fill(new Path2D('M12 -13L0 -' + length + 'V0Z'));
    }
    for (const [r, color] of [[25, '#301a0d'], [21, '#ffe0a3'], [16, colours[side]]] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#fff1c9';
    g.fill(new Path2D('M-11 2L-6 -10L6 -10L0 -5Z'));
    g.restore();
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  lettering = new LitMaterial({ map, alphaTest: .38, roughness: .8, envMapIntensity: .06 });
  return lettering;
}

function engravings() {
  const f = new Facets();
  for (let side = 0; side < 4; side++) {
    const c = Math.cos(side * Math.PI / 2), s = Math.sin(side * Math.PI / 2);
    const stamp = (x: number, z: number, slot: number, r: number, px: number) => {
      const point = (a: number, b: number) => {
        const u = x + r * a, v = z + r * b;
        return f.corner([c*u - s*v, flat, s*u + c*v], [0, 1, 0],
          [(slot + a * px) / 1536, 1 - (64 + 128 * side + b * px) / 512]);
      };
      f.quad(point(-1,-1), point(1,-1), point(1,1), point(-1,1), [0,1,0]);
    };
    for (let i = 0; i < WIDTH; i++) {
      const x = (i - 6.5) * cell;
      const outside = Math.abs(x) > half;
      // Short rails begin beyond the inside corner, so centre the inscription
      // in the exposed length of the rail rather than under the moulding.
      const shift = outside ? Math.sign(x) * inset : 0;
      stamp(x + shift, (outside ? half : end) + inset, 96*i + 48, .015, 45);
    }
    for (const sign of [-1, 1]) stamp(sign * (half + inset), end + inset, 1440, .009, 60);
  }
  return f.geometry();
}

export function tray(home: boolean) {
  const root = new Node();
  const pale = chessWood(home ? 0xf3ebd7 : 0xf1d19f);
  const dark = chessWood(home ? 0x1a3041 : 0x20443a);
  const frame = chessWood(home ? 0x291a1c : 0x51281c);
  const brass = chessWood(0xd6a967);
  dark.metalness = .32;
  dark.envMapIntensity = .06;
  for (let y = 0; y < WIDTH; y++) for (let x = 0; x < WIDTH; x++) {
    const at = square(x,y);
    if (at < 0) continue;
    const across = (x + y) % 2 === 0;
    veneer(root, cell, cell, [(x - 6.5)*cell, BOARD.thick, (y - 6.5)*cell], across ? pale : dark, across, at);
  }
  // Nested bands meet end to end. The tiny inner reveal outlines the field.
  let d = 0;
  for (const [width, mat] of [[.0016, frame], [band - .0016, brass]] as const) {
    for (const sign of [-1, 1]) for (const across of [true, false]) {
      const strip = (x: number, z: number, length: number) => {
        const p = sign * (z + d + width / 2);
        if (across) veneer(root, length, width, [x, BOARD.thick, p], mat, true, 90 + sign);
        else veneer(root, width, length, [p, BOARD.thick, x], mat, false, 95 + sign);
      };
      strip(0, end, (half + d + (across ? width : 0)) * 2);
      for (const dir of [-1, 1]) strip(dir * ((end + half) / 2 + d + (across ? width : 0)), half, end - half);
    }
    d += width;
  }
  part(root, mouldingOf(end + band, half + band), frame);
  part(root, engravings(), atlas());
  mergeChildren(root);
  root.traverse(n => { (n as Mesh).castShadow = false; });
  return root;
}

// One draw for all the soft shadows. Update the moving footprint with the
// piece, contracting and fading it into the base as the hand lifts away.
export function shadows(root: Node, men: Map<Man, Node>) {
  const f = new Facets();
  for (let i = 0; i < 64; i++) {
    const v = (x: number, z: number) => f.corner([0, top + .00028, 0], [0,1,0], [x, 1-z]);
    f.quad(v(0,0), v(1,0), v(1,1), v(0,1), [0,1,0]);
  }
  const geo = f.geometry(), pos = geo.getAttribute('position');
  const mesh = part(root, geo, footShadow());
  mesh.castShadow = mesh.frustumCulled = false;
  let count = 0;
  return () => {
    let i = 0;
    for (const [man, n] of men) {
      const { x, y, z } = n.position;
      const r = (man.kind === 'p' ? .018 : .021) * Math.max(0, 1 - (y - top) / .055);
      for (let j = 0; j < 4; j++) {
        pos.setXYZ(i++, x + .004 + (j === 1 || j === 2 ? 1.3 : -1.3)*r, top + .00028, z + (j < 2 ? -r : r));
      }
    }
    for (let j = i; j < count; j++) pos.setXYZ(j, 0, 0, 0);
    count = i;
    pos.needsUpdate = true;
  };
}
