// Hollis's ink-blue wool. The sleeve turnbacks and the foot of the coat
// have a woven band of blind arches, like the tops of the library windows.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';
import { mulberry } from '../../util';

type Cloth = 'wool' | 'cuff' | 'coat' | 'collar';
const cache = new Map<Cloth, CanvasTexture>();

export function vestment(piece: Cloth): CanvasTexture {
  const prior = cache.get(piece);
  if (prior) return prior;
  const cv = document.createElement('canvas'), rng = mulberry(301);
  const w = cv.width = 128, h = cv.height = piece === 'coat' ? 768 : 384;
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
  for (let i = 0; i < w * h / 18; i++) {
    c.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.19)' : 'rgba(255,234,197,0.12)';
    c.fillRect(rng() * w, rng() * h, 1 + 4 * rng(), 1);
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace; t.wrapS = RepeatWrapping; t.anisotropy = 4;
  cache.set(piece, t);
  return t;
}
