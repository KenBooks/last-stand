// The open book on Hollis's chest and the vault key below his belt
// share a border inspired by the margins of illuminated manuscripts.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';
import { mulberry } from '../../util';

type Cloth = 'stole' | 'mantle' | 'skirt' | 'cuff' | 'belt' | 'hood';
const cache = new Map<Cloth, CanvasTexture>();

export function vestment(piece: Cloth): CanvasTexture {
  const prior = cache.get(piece);
  if (prior) return prior;
  const cv = document.createElement('canvas'), rng = mulberry(301);
  const w = cv.width = piece === 'stole' ? 256 : 128;
  const h = cv.height = piece === 'stole' ? 1024 : piece === 'skirt' ? 768 : 384;
  const c = cv.getContext('2d')!;
  const deep = '#42192a', wine = '#822535', umber = '#734124', gold = '#e0aa55', silk = '#ffe2a0';
  const rect = (x: number, y: number, a: number, b: number, colour: string) => {
    c.fillStyle = colour; c.fillRect(x, y, a, b);
  };
  const line = (d: string, colour: string, width = 2) => {
    c.lineWidth = width; c.strokeStyle = colour; c.stroke(new Path2D(d));
  };
  const fill = (d: string, colour: string) => {
    c.fillStyle = colour; c.fill(new Path2D(d));
  };
  const gem = (x: number, y: number, r: number, colour: string) => {
    c.fillStyle = colour; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  };
  // A paired, curling leaf, repeated along the woven selvedges.
  function sprig(x: number, y: number, size: number, colour: string) {
    c.save(); c.translate(x, y); c.scale(size, size);
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1);
      line('M0 20 C24 6 20 -17 10 -10 Q6 -4 12 -3', colour, 1.7);
      fill('M0 14 Q0 2 10 0 Q8 9 0 14', colour);
      c.restore();
    }
    fill('M0 7 Q-9 -7 0 -20 Q9 -7 0 7', colour);
    c.restore();
  }
  function border(y: number, scale: number) {
    c.save(); c.translate(0, y); c.scale(1, scale);
    rect(0, -30, w, 60, deep);
    for (const side of [-1, 1]) {
      rect(0, 27 * side - 2, w, 5, umber);
      rect(0, 27 * side - 1, w, 2, silk);
      rect(0, 21 * side, w, 1.5, gold);
      for (let i = 0; i < w; i += 6) rect(i, 33 * side, 4, 2, gold);
    }
    for (let i = 0; i < w; i += 64) {
      c.save(); c.translate(i + 32, 0);
      line('M-32 0 Q-16 -1 0 -19 Q16 -1 32 0 Q16 1 0 19 Q-16 1 -32 0Z', gold, 2);
      sprig(0, 0, 0.68, silk); gem(-30, 0, 2.3, gold);
      c.restore();
    }
    c.restore();
  }
  const dark = piece === 'skirt' || piece === 'cuff';
  rect(0, 0, w, h, dark ? '#394258' : wine);
  // A damask repeat in the field. The large motifs remain readable in low light.
  c.globalAlpha = 0.12;
  for (let row = 0; row * 48 < h; row++) {
    for (let x = row % 2 ? 16 : 48; x < w; x += 64) sprig(x, 24 + row * 48, 0.85, dark ? '#9caac5' : '#efae86');
  }
  c.globalAlpha = 1;
  if (piece === 'stole') {
    // Mirrored borders of the illuminated page, with a thin line of gold couching.
    for (const side of [-1, 1]) {
      c.save(); c.translate(side === 1 ? 0 : w, 0); c.scale(side, 1);
      rect(0, 0, 33, h, deep);
      for (const x of [4, 29, 39]) rect(x, 0, x === 4 ? 4 : 2, h, gold);
      for (let y = 0; y < h; y += 24) {
        sprig(18, y, 0.52, gold);
        rect(34, y, 2, 9, silk);
      }
      c.restore();
    }
    c.save(); c.translate(128, 294);
    // Gilded leaves of an open volume below the flame of the reading lamp.
    for (let k = 0; k < 20; k++) {
      c.rotate(Math.PI / 10);
      rect(-1, -81, 2, k % 2 ? 11 : 23, gold);
    }
    fill('M0 -64 C28 -27 10 -18 0 -16 C-24 -23 -2 -47 0 -64', gold);
    fill('M0 -46 Q10 -27 0 -20 Q-8 -25 0 -46', silk);
    for (const s of [-1, 1]) {
      c.save(); c.scale(s, 1);
      fill('M0 5 Q26 -14 66 -9 L66 42 Q31 38 0 54Z', deep);
      line('M0 5 Q26 -14 66 -9 L66 42 Q31 38 0 54Z', gold, 4);
      fill('M3 4 Q25 -14 58 -15 L58 31 Q28 31 3 45Z', silk);
      for (let y = 11; y < 41; y += 8) line(`M10 ${y} q17 -10 41 -12`, umber, 2);
      c.restore();
    }
    sprig(0, 87, 1.1, gold);
    c.restore();
    // The library key inside a pointed arch and two laurel branches.
    c.save(); c.translate(128, 734);
    line('M0 -170 C0 -107 75 -110 75 -27 V96 Q75 163 0 195 Q-75 163 -75 96 V-27 C-75 -110 0 -107 0 -170Z', gold, 2);
    sprig(0, -97, 1, silk);
    for (const s of [-1, 1]) {
      c.save(); c.scale(s, 1);
      line('M0 169 Q76 119 49 -52', gold, 2);
      for (let i = 0; i < 10; i++) {
        const y = 139 - i * 19;
        c.save(); c.translate(53 - 0.0016 * (y - 22) ** 2, y);
        c.rotate(i * 0.07 - 0.47);
        fill('M0 0 Q-15 -6 -13 -22 Q-1 -17 0 0 M1 -5 Q2 -21 13 -27 Q15 -12 1 -5', gold);
        c.restore();
      }
      c.restore();
    }
    gem(0, -24, 33, gold); gem(0, -24, 27, deep);
    for (let k = 0; k < 4; k++) {
      c.save(); c.translate(0, -24); c.rotate(k * Math.PI / 2);
      gem(0, -11, 10, silk); gem(0, -11, 6, deep); c.restore();
    }
    rect(-5, 6, 10, 117, gold); rect(-3, 7, 2, 115, silk);
    for (const y of [15, 26, 82, 120]) rect(-10, y, 20, 5, silk);
    fill('M0 91 H28 V102 H18 V108 H28 V117 H0Z', gold);
    c.restore();
    border(978, 0.95);
  } else if (piece === 'belt') {
    rect(0, 0, w, h, '#532d24');
    for (const y of [22, 336]) {
      rect(0, y, w, 19, '#ac703e');
      for (let i = 0; i < w; i += 8) rect(i, y + 4, 5, 8, gold);
    }
    for (const x of [32, 96]) {
      gem(x, 192, 8, umber); rect(x - 3, 167, 6, 50, gold);
    }
  } else {
    const size = piece === 'skirt' ? 1.12 : piece === 'cuff' ? 0.83 : 0.94;
    if (dark) rect(0, h - 80 * size, w, 80 * size, wine);
    border(h - 43 * size, size);
    rect(0, h - 4, w, 4, silk);
    if (piece === 'skirt') {
      for (const x of [3, 125]) rect(x, 0, 1.5, h - 90, '#927653');
      sprig(64, h - 130, 1.6, gold);
      gem(64, h - 179, 3, silk);
    }
    if (piece === 'mantle') {
      sprig(64, 262, 1.7, '#ce9249');
      rect(0, 190, w, 3, gold);
    }
    if (piece === 'hood') {
      for (const x of [4, 119]) rect(x, 0, 4, h - 76, gold);
      sprig(64, 192, 2.3, gold);
    }
  }
  // Break the flat fill with irregular yarn, also across the embroidery.
  for (let i = 0; i < w * h / 14; i++) {
    c.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,225,161,0.12)';
    c.fillRect(rng() * w, rng() * h, 1 + 4 * rng(), 1);
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace; t.wrapS = RepeatWrapping; t.anisotropy = 4;
  cache.set(piece, t);
  return t;
}
