// Hollis's ink-blue wool. The sleeve turnbacks and the foot of the coat
// have a woven band of blind arches, like the tops of the library windows.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';
import { mulberry } from '../../util';

type Cloth = 'wool' | 'cuff' | 'coat' | 'collar' | 'lapel' | 'pages' | 'stock';
const cache = new Map<Cloth, CanvasTexture>();

/** Enamel on the two leaves of the book pin. The gutter divides the
 * texture in half so that the initial and the star face one another. */
function illuminate(c: CanvasRenderingContext2D) {
  c.fillStyle = '#fff0c4';
  c.fillRect(0, 0, 384, 256);
  for (const left of [0, 192]) {
    const gilt = '#ad6725', ink = '#46241e', red = '#942431';
    c.save(); c.translate(left, 0);
    c.strokeStyle = gilt; c.lineWidth = 4;
    c.strokeRect(12, 12, 168, 232);
    for (const x of [12, 180]) for (const y of [12, 244]) {
      c.save(); c.translate(x, y); c.rotate(Math.PI / 4);
      c.fillStyle = red; c.fillRect(-7, -7, 14, 14); c.restore();
    }
    if (!left) {
      c.fillStyle = red; c.fillRect(26, 32, 70, 84);
      c.fillStyle = '#ffdf85';
      for (const x of [40, 71]) {
        c.fillRect(x, 46, 11, 56);
        for (const y of [42, 99]) c.fillRect(x - 6, y, 23, 7);
      }
      c.fillRect(46, 71, 30, 7);
    } else {
      c.save(); c.translate(96, 75); c.fillStyle = '#203759';
      c.beginPath(); c.arc(0, 0, 46, 0, 2 * Math.PI); c.fill();
      c.fillStyle = '#ffdf85'; c.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = k * Math.PI / 8, r = k % 2 ? 11 : k % 4 ? 27 : 42;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath(); c.fill();
      c.fillStyle = red; c.beginPath(); c.arc(0, 0, 7, 0, 2 * Math.PI); c.fill();
      c.restore();
    }
    for (let row = 0; row < 9; row++) {
      if (left && row < 4) continue;
      const start = row < 4 ? 108 : 28, end = row === 8 ? 120 : 164;
      c.fillStyle = row === 4 ? red : ink;
      for (let x = start; x < end; x += 36) c.fillRect(x, 38 + row * 22, Math.min(31, end - x), 8);
    }
    c.restore();
  }
  const shadow = c.createLinearGradient(162, 0, 222, 0);
  shadow.addColorStop(0, '#51270600'); shadow.addColorStop(0.5, '#512706aa'); shadow.addColorStop(1, '#51270600');
  c.fillStyle = shadow; c.fillRect(162, 0, 60, 256);
}

export function vestment(piece: Cloth): CanvasTexture {
  const prior = cache.get(piece);
  if (prior) return prior;
  const cv = document.createElement('canvas'), rng = mulberry(301);
  const w = cv.width = piece === 'pages' ? 384 : 128;
  const h = cv.height = piece === 'pages' ? 256 : piece === 'coat' ? 768 : 384;
  const c = cv.getContext('2d')!;
  const rect = (x: number, y: number, a: number, b: number, colour: string) => {
    c.fillStyle = colour; c.fillRect(x, y, a, b);
  };
  rect(0, 0, w, h, piece === 'collar' ? '#263048' : '#394c70');
  // Fine herringbone, with differently coloured thread across the warp.
  for (let y = -12; y < h; y += 6) {
    c.beginPath();
    for (let x = 0; x <= w; x += 8) c.lineTo(x, y + (x % 16 ? 6 : 0));
    c.strokeStyle = 'rgba(167,186,220,0.072)'; c.lineWidth = 2; c.stroke();
  }
  if (piece === 'cuff' || piece === 'coat') {
    const edge = h - (piece === 'cuff' ? 73 : 48);
    rect(0, edge, w, h - edge, '#192338');
    for (const y of [edge, h - 8]) {
      rect(0, y, w, 3, '#9d947c');
      for (let x = 0; x < w; x += 7) rect(x, y + 4, 4, 1, '#d6c5a2');
    }
    for (let x = 0; x < w; x += 32) {
      c.beginPath(); c.moveTo(x, h - 10);
      c.bezierCurveTo(x, edge + 21, x + 4, edge + 23, x + 16, edge + 10);
      c.bezierCurveTo(x + 28, edge + 23, x + 32, edge + 21, x + 32, h - 10);
      c.strokeStyle = '#65758a'; c.stroke();
      rect(x + 15, edge + 20, 2, 7, '#bcb196');
    }
  }
  if (piece === 'collar') {
    // Small sprays of laurel between two lines of running stitch.
    rect(0, 22, w, 58, '#182133');
    for (const y of [22, 76, 292]) {
      rect(0, y, w, 3, '#9b835e');
      for (let x = 0; x < w; x += 8) rect(x, y + 4, 5, 2, '#d3b882');
    }
    for (let x = 0; x < w; x += 64) {
      c.fillStyle = '#b09566'; c.beginPath(); c.arc(x, 52, 4, 0, 2 * Math.PI); c.fill();
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
        c.fillStyle = i === 2 ? '#b6a47f' : '#798ba2';
        c.beginPath(); c.ellipse(x + 32 + side * (6 + 7 * i), 42 + i * 8, 8, 4, side * 0.86, 0, 2 * Math.PI); c.fill();
      }
    }
  } else if (piece === 'pages') {
    illuminate(c);
  } else if (piece === 'lapel') {
    rect(0, 0, w, h, '#191e32');
    for (const x of [5, 117]) {
      rect(x, 0, 3, h, '#615b51');
      for (let y = 3; y < h; y += 9) rect(x + 1, y, 2, 5, '#b49c75');
    }
    for (let y = 16; y < h; y += 32) {
      c.save(); c.translate(18, y); c.rotate(Math.PI / 4);
      c.strokeStyle = '#605b53'; c.lineWidth = 2; c.strokeRect(-5, -5, 10, 10); c.restore();
    }
  } else if (piece === 'stock') {
    rect(0, 0, w, h, '#f5edd9');
    for (let x = 0; x < w; x += 8) rect(x, 0, 1, h, '#dacfbf');
    for (const x of [6, 119]) rect(x, 0, 2, h, '#b4a28c');
    for (const y of [h - 27, h - 8]) rect(0, y, w, 3, '#b38c57');
    for (let x = 8; x < w; x += 16) {
      c.save(); c.translate(x, h - 16); c.rotate(Math.PI / 4);
      c.strokeStyle = '#a98e66'; c.lineWidth = 2; c.strokeRect(-4, -4, 8, 8); c.restore();
    }
  }
  for (let i = 0; i < w * h / (piece === 'pages' ? 85 : 18); i++) {
    c.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.19)' : 'rgba(255,234,197,0.12)';
    c.fillRect(rng() * w, rng() * h, 1 + 4 * rng(), 1);
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace; t.wrapS = RepeatWrapping; t.anisotropy = 4;
  cache.set(piece, t);
  return t;
}
