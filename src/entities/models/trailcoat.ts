// Panel cuts and fern embroidery travel in the existing cloth UVs. A single
// shared map per cut keeps the thread on the cloth through every skirt fold.
import { type Geometry, type Texture } from '../../engine/api/index.ts';
import { textureFromCanvas, wool } from '../../core/textures';
import { TAU } from '../../util';

type Cut = 'body' | 'tails' | 'quiver';
const maps = new Map<Cut, Texture>();

function fern(c: CanvasRenderingContext2D, x: number, y: number, scale: number, angle: number) {
  c.save();
  c.translate(x, y); c.rotate(angle); c.scale(scale, scale);
  c.strokeStyle = '#ecbd63'; c.lineWidth = 2.6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-7, -70, 8, -143); c.stroke();
  for (let i = 0; i < 9; i++) for (const sign of [-1, 1]) {
    const t = (i + (sign === 1 ? 0.4 : 0)) / 9;
    const w = 10 + 24 * Math.sin(Math.PI * (0.18 + t * 0.82));
    c.save();
    c.translate(-3 + 11 * t * t, -17 - 117 * t); c.scale(sign, 1);
    c.fillStyle = i % 2 ? '#f2ce7c' : '#ce9647';
    c.beginPath(); c.moveTo(0, 0);
    c.quadraticCurveTo(w * 0.24, -9, w, -19);
    c.quadraticCurveTo(w * 0.55, -6, 0, 0); c.fill();
    c.restore();
  }
  c.restore();
}

export function needlework(cut: Cut): Texture {
  const cached = maps.get(cut);
  if (cached) return cached;
  const cv = document.createElement('canvas');
  const w = cv.width = cut === 'quiver' ? 256 : 1024, h = cv.height = 512;
  const c = cv.getContext('2d')!;
  c.fillStyle = cut === 'quiver' ? '#64402a' : '#374f40';
  c.fillRect(0, 0, w, h);
  const line = (x: number, y: number, a: number, b: number, width = 3) => {
    c.beginPath(); c.moveTo(x, y); c.lineTo(a, b);
    c.strokeStyle = '#281c16'; c.lineWidth = width + 3; c.stroke();
    c.strokeStyle = '#d3ab68'; c.lineWidth = width; c.stroke();
  };
  if (cut === 'quiver') {
    for (let i = 0; i < 2; i++) {
      const x = i * 128 + 64;
      c.fillStyle = '#432924'; c.fillRect(x - 45, 0, 90, h);
      for (const d of [-44, 44]) line(x + d, 0, x + d, h, 2);
      fern(c, x, 246, 1.04, -0.02); fern(c, x, 409, 0.78, -0.04);
    }
    for (const y of [12, 42, 260, 430, 470]) line(0, y, w, y, 3);
  } else {
    for (const x of [0, 512, 1024]) {
      const tails = cut === 'tails', flare = tails ? 122 : 62;
      for (const s of [-1, 1]) {
        c.save(); c.translate(x, 0); c.scale(s, 1);
        c.fillStyle = '#20383d';
        c.beginPath(); c.moveTo(0, 0); c.lineTo(48, 0); c.lineTo(flare, h); c.lineTo(0, h); c.fill();
        line(48, 0, flare, h, 2);
        line(6, 0, 6, h, 3);
        if (!tails) {
          c.fillStyle = '#596136'; c.beginPath(); c.moveTo(177, 97);
          c.lineTo(130, h); c.lineTo(85, h); c.closePath(); c.fill();
          line(177, 97, 85, h, 2);
        }
        if (tails && x === 512) fern(c, 28, 464, 0.82, 0.36);
        else if (tails) fern(c, 35, 465, 0.84, 0.32);
        else fern(c, 36, 215, 0.94, 0.48);
        c.restore();
      }
    }
    if (cut === 'tails') for (const y of [486, 493, 508]) line(0, y, w, y, y === 493 ? 4 : 2);
  }
  // Use the same wool grain as the sleeves, even under the embroidery.
  c.globalCompositeOperation = 'multiply';
  c.globalAlpha = 0.44;
  c.fillStyle = c.createPattern(wool().albedo, 'repeat')!;
  c.fillRect(0, 0, w, h);
  const map = textureFromCanvas(cv);
  maps.set(cut, map);
  return map;
}

/** The cut's two halves meet at the front and rear plackets. */
export function bodyUV(g: Geometry, waist = false) {
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const a = Math.abs(Math.atan2(p.getX(i), p.getZ(i)));
    uv.setXY(i, a / TAU, waist ? (p.getY(i) + 0.05) * 0.72 : (p.getY(i) + 0.12) / 0.42);
  }
  return g;
}

export function tailUV(g: Geometry, radial: number, rows: number) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, i % (radial + 1) / radial, 1 - Math.floor(i / (radial + 1)) / rows);
}
