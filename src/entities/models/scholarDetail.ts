// Hollis has the mage's sculpt. Paint a private copy so the creases follow the skin
// through a blink or smile without changing a hero who shares this face.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';
import { faceCanvases, faceGrid } from '../../core/textures';
import { mulberry } from '../../util';
import { gridP } from './face';

let aged: CanvasTexture | undefined;
export function scholarSkin(): CanvasTexture | undefined {
  if (aged) return aged;
  const base = faceCanvases('mage').albedo, grid = faceGrid('mage');
  if (!grid || base.width === 1) return;
  const cv = document.createElement('canvas');
  cv.width = base.width; cv.height = base.height;
  const c = cv.getContext('2d')!, random = mulberry(67);
  c.drawImage(base, 0, 0);
  // Map a mark in mm to the face's nonuniform paint grid. Find its height
  // and width alternately, staying on the front of the head.
  const p = { x: 0, y: 0, z: 0 };
  const mark = (x: number, y: number): [number, number] => {
    const g = grid;
    let u = 0.5, v = 0.5;
    for (let pass = 0; pass < 3; pass++) {
      let lo = 0, hi = 1;
      for (let i = 0; i < 12; i++) {
        v = (lo + hi) / 2;
        if (gridP(g, u * g.nu, v * g.nv, p).y < y) lo = v; else hi = v;
      }
      lo = 0.12; hi = 0.88;
      for (let i = 0; i < 12; i++) {
        u = (lo + hi) / 2;
        if (gridP(g, u * g.nu, v * g.nv, p).x < x) lo = u; else hi = u;
      }
    }
    return [u * cv.width, (1 - v) * cv.height];
  };
  // A shallow shadow with a thin edge catching light, fading out at each end.
  function crease(strength: number, path: (t: number) => [number, number]) {
    const pts = Array.from({ length: 17 }, (_, i) => mark(...path(i / 16)));
    c.lineCap = 'round';
    for (const [width, offset, opacity] of [[4, 0, 0.22], [1.5, 1.8, 0.58], [1.6, 0, 1]]) {
      c.strokeStyle = offset ? '#ffdbab' : '#542520';
      c.lineWidth = width;
      for (let i = 1; i < pts.length; i++) {
        c.globalAlpha = opacity * strength * Math.sin(Math.PI * (i - 0.5) / 16);
        c.beginPath();
        c.moveTo(pts[i - 1][0], pts[i - 1][1] + offset);
        c.lineTo(pts[i][0], pts[i][1] + offset);
        c.stroke();
      }
    }
  }
  for (const [y, w] of [[149, 39], [158, 46], [167, 33]]) {
    crease(0.23, t => [w * (2 * t - 1), y + 1.2 * Math.cos(11 * t + y * 0.09) + 0.5 * Math.sin(22 * t + y)]);
  }
  for (const s of [-1, 1]) {
    crease(0.24, t => [s * (5 + 4 * t * t), 123 + t * 21]);
    crease(0.38, t => [s * (15 + 33 * t), 106 - 8 * Math.sin(Math.PI * t) + 2 * t]);
    for (const tilt of [-10, -4, 3]) crease(0.35, t => [s * (44 + 15 * t), 113 + tilt * t]);
    crease(0.32, t => [s * (13 + 21 * t - 4 * t * t), 76 - 34 * t]);
    // Small uneven patches of sun on each cheekbone and temple.
    c.fillStyle = '#793b26';
    for (let i = 0; i < 50; i++) {
      const at = mark(s * (32 + 22 * random()), (i < 35 ? 82 : 142) + random() * 16);
      c.globalAlpha = 0.08 + 0.18 * random();
      c.beginPath();
      c.ellipse(...at, 1 + random() * 3, 1 + random() * 2, random() * Math.PI, 0, 2 * Math.PI);
      c.fill();
    }
  }
  aged = new CanvasTexture(cv);
  aged.colorSpace = SRGBColorSpace; aged.wrapS = RepeatWrapping; aged.anisotropy = 8;
  return aged;
}
