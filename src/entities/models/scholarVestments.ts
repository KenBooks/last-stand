// Hollis binds and repairs books. His clothes use the same saddle stitch
// on the tooled leather and a much finer running stitch on the linen.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';
import { mulberry } from '../../util';

type Cloth = 'apron' | 'belt' | 'cap' | 'collar' | 'linen' | 'vest';
const cache = new Map<Cloth, CanvasTexture>();

export function vestment(piece: Cloth): CanvasTexture {
  const prior = cache.get(piece);
  if (prior) return prior;
  const cv = document.createElement('canvas'), rng = mulberry(301);
  const w = cv.width = piece === 'apron' ? 512 : 128;
  const h = cv.height = piece === 'apron' ? 768 : 256;
  const c = cv.getContext('2d')!;
  const rect = (x: number, y: number, a: number, b: number, colour: string) => {
    c.fillStyle = colour; c.fillRect(x, y, a, b);
  };
  function seam(x: number, y: number, dx: number, dy: number, dark: string, light: string) {
    c.save(); c.translate(x, y); c.rotate(Math.atan2(dy, dx));
    const len = Math.hypot(dx, dy);
    rect(0, -2, len, 5, dark);
    for (let i = 0; i < len; i += 8) rect(i, -1, 5, 2, light);
    c.restore();
  }
  const hide = '#50261b', thread = '#e6b77b';
  if (piece === 'apron') {
    const tan = c.createRadialGradient(200, 390, 42, 256, 330, 466);
    tan.addColorStop(0, '#c37e43'); tan.addColorStop(0.68, '#a4552b'); tan.addColorStop(1, '#60301e');
    c.fillStyle = tan; c.fillRect(0, 0, w, h);
    // Stretch marks, scuffs, and ink where he wipes the nib.
    for (let i = 0; i < 1300; i++) {
      c.save(); c.translate(rng() * w, rng() * h); c.rotate(rng() - 0.5);
      rect(0, 0, 3 + rng() * 63, rng() * 2, 'rgba(255,218,146,0.085)'); c.restore();
    }
    for (let i = 0; i < 46; i++) {
      c.beginPath();
      c.ellipse(365 + (rng() - 0.5) * 122, 527 + (rng() - 0.5) * 135, 1 + rng() ** 4 * 8, 2 + rng() ** 4 * 16, -0.5, 0, 2 * Math.PI);
      c.fillStyle = 'rgba(35,24,28,0.56)'; c.fill();
    }
    for (const x of [12, w - 12]) seam(x, 0, 0, h - 12, hide, thread);
    seam(12, h - 12, w - 24, 0, hide, thread);
    // A divided patch pocket with folded slips and the ends of two pencils.
    rect(52, 271, 378, 197, '#61361f');
    for (const [x, y, angle, colour] of [[88, 224, -0.11, '#ead2a5'], [97, 247, 0.07, '#f4e1b6']] as const) {
      c.save(); c.translate(x, y); c.rotate(angle);
      rect(0, 0, 138, 111, colour);
      for (let j = 0; j < 6; j++) rect(13, 12 + 8 * j, 70 + rng() * 44, 2, '#997753');
      c.restore();
    }
    for (const x of [308, 348]) {
      rect(x, x - 138, 18, 158, x === 308 ? '#55281b' : '#334145');
      rect(x + 3, x - 138, 4, 115, '#e4bb71'); rect(x, x - 134, 18, 8, thread);
    }
    rect(57, 268, 373, 187, '#804023'); rect(59, 271, 369, 173, '#99502b');
    rect(57, 269, 373, 6, '#cd8c50');
    for (const x of [65, 271, 395, 422]) seam(x, 275, 0, 163, hide, thread);
    for (const y of [282, 440]) seam(65, y, 357, 0, hide, thread);
    for (const x of [72, 265, 415]) {
      c.fillStyle = '#e6b573'; c.beginPath(); c.arc(x, 288, 6, 0, Math.PI * 2); c.fill();
    }
  } else if (piece === 'belt') {
    rect(0, 0, w, h, hide);
    rect(0, 9, w, h - 18, '#72361e');
    for (const y of [26, 230]) seam(0, y, w, 0, hide, thread);
    c.fillStyle = '#2e1812'; c.beginPath(); c.ellipse(64, 128, 5, 14, 0, 0, 2 * Math.PI); c.fill();
  } else if (piece === 'linen') {
    rect(0, 0, w, h, '#ead7ae');
    for (let x = 2; x < w; x += 16) rect(x, 0, 1, h, '#cbb896');
    rect(0, 208, w, 48, '#c2a67d');
    for (const y of [211, 239, 247]) rect(0, y, w, 4, '#346260');
    seam(0, 220, w, 0, '#987c5c', '#fff0d2');
  } else if (piece === 'collar') {
    rect(0, 0, w, h, '#b76920');
    for (let j = 0; j < h; j += 64) {
      rect(0, j, w, 8, '#934819'); rect(0, j + 12, w, 2, '#edb65f');
      rect(j / 2, 0, 3, h, '#cf8735');
    }
  } else if (piece === 'cap') {
    rect(0, 0, w, h, '#145552'); rect(0, 210, w, 46, '#3b2419');
    seam(0, 219, w, 0, '#271914', '#d29e5b');
    seam(0, 246, w, 0, '#271914', '#d29e5b');
  } else {
    rect(0, 0, w, h, '#175f5b');
    for (let y = -64; y <= h; y += 64) {
      for (const s of [-1, 1]) {
        c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + s * 128);
        c.strokeStyle = '#144948'; c.lineWidth = 3; c.stroke();
        c.strokeStyle = '#398378'; c.setLineDash([3, 5]); c.lineWidth = 1.4; c.stroke(); c.setLineDash([]);
      }
    }
  }
  for (let i = 0; i < w * h / 22; i++) {
    c.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.17)' : 'rgba(255,234,197,0.14)';
    c.fillRect(rng() * w, rng() * h, 1 + 4 * rng(), 1);
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace; t.wrapS = RepeatWrapping; t.anisotropy = 4;
  cache.set(piece, t);
  return t;
}
