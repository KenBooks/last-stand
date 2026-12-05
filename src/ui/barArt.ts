// The bottom bar's ornaments painted with the canvas (#973's kit pictures; `bottomBar.ts`, `hotbarPanel.ts`): the
// gold leaves beyond the orbs (the orbs themselves: `barOrb.ts`), the jewel under the skill bar, a skill slot's gold
// bevel, and the gold they share. All procedural, all our own (the look the owner asked for:
// a dark-metal frame with gold filigree), painted once a scale in px of the art (the atlas's context is scaled to
// the screen already, `scale` only for blurs), shared by every panel showing them (`picture(..., true)`).

type Paint = (c: CanvasRenderingContext2D, scale: number) => void;

/** a wing beyond an orb: its box, and how far it reaches past the orb's box */
export const WING = { w: 54, h: 100, out: 26 };
/** the jewel under the skill bar (its box, and how far it sits over the tray's edge) */
export const KEEL = { w: 40, h: 16, over: 3 };
/** a slot's bevel: its box round the slot (px), the gold band's width */
export const BEVEL = 76;
const BAND = 5;

/** the gold, lit from the top left: its light, its body and its shade */
const GOLD = ['#fbe3a0', '#d0a055', '#6e4a1e'];
export const GOLD_LINE = '#2a1a0a';

/** A gold gradient across `x0,y0`..`x1,y1`. */
export function gold(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): CanvasGradient {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, GOLD[0]);
  g.addColorStop(0.45, GOLD[1]);
  g.addColorStop(1, GOLD[2]);
  return g;
}

/** A line drawn twice: dark under, gold over, so it reads against any ground. */
export function goldStroke(c: CanvasRenderingContext2D, path: () => void, width: number, x0: number, y0: number,
  x1: number, y1: number): void {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = GOLD_LINE;
  c.lineWidth = width + 1.6;
  path();
  c.stroke();
  c.strokeStyle = gold(c, x0, y0, x1, y1);
  c.lineWidth = width;
  path();
  c.stroke();
}

/** A small diamond stud at `x`, `y`, `r` from its middle to a point. */
export function stud(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.moveTo(x, y - r);
  c.lineTo(x + r * 0.75, y);
  c.lineTo(x, y + r);
  c.lineTo(x - r * 0.75, y);
  c.closePath();
  c.fillStyle = gold(c, x - r, y - r, x + r, y + r);
  c.fill();
  c.lineWidth = 0.8;
  c.strokeStyle = GOLD_LINE;
  c.stroke();
}

/** A blade of a wing: from its root (hidden under the orb's ring) at `x0`, `y0` out to its point at `x1`, `y1`,
 *  `wide` across its belly, bowed by `bow` (px, toward the top for less than 0), in gold with a lit vein. */
function blade(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, wide: number,
  bow: number): void {
  const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2 + bow];
  const length = Math.hypot(x1 - x0, y1 - y0);
  const [nx, ny] = [-(y1 - y0) / length, (x1 - x0) / length];
  c.beginPath();
  c.moveTo(x0 + nx * wide * 0.5, y0 + ny * wide * 0.5);
  c.quadraticCurveTo(mx + nx * wide, my + ny * wide, x1, y1);
  c.quadraticCurveTo(mx - nx * wide, my - ny * wide, x0 - nx * wide * 0.5, y0 - ny * wide * 0.5);
  c.closePath();
  c.fillStyle = gold(c, 0, Math.min(y0, y1) - wide, 0, Math.max(y0, y1) + wide);
  c.fill();
  c.lineWidth = 1;
  c.strokeStyle = GOLD_LINE;
  c.stroke();
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo(mx, my, x1, y1);
  c.lineWidth = 0.8;
  c.strokeStyle = 'rgba(255, 246, 214, .7)';
  c.stroke();
}

/** A wing beyond an orb, `WING` in size, the left one (`mirror` for the right): gold leaves fanned out from under
 *  the orb's ring: a long one straight out, a broad one swept up and one down, a small one between each pair. */
export function paintWing(mirror: boolean): Paint {
  return (c, scale) => {
    if (mirror) {
      c.translate(WING.w, 0);
      c.scale(-1, 1);
    }
    const mid = WING.h / 2;
    const root = WING.w - 6;
    c.save();
    c.shadowColor = 'rgba(0,0,0,.75)';
    c.shadowBlur = 5 * scale;
    c.shadowOffsetY = 2 * scale;
    blade(c, root, mid - 8, 20, mid - 19, 5, 3);
    blade(c, root, mid + 8, 20, mid + 19, 5, -3);
    blade(c, root, mid - 22, 12, mid - 46, 9.5, 10);
    blade(c, root, mid + 22, 12, mid + 46, 9.5, -10);
    blade(c, root, mid, 1, mid, 10, 0);
    c.restore();
  };
}

/** A gem's facets, a lozenge `w` by `h` round `x`, `y`: lit at its top left, deep at its foot, a spark on it. */
function gem(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, scale: number): void {
  const top = y - h / 2;
  const foot = y + h / 2;
  // (its setting, then its glow)
  c.save();
  c.shadowColor = 'rgba(255, 200, 90, .7)';
  c.shadowBlur = 8 * scale;
  c.beginPath();
  c.moveTo(x, top - 3);
  c.lineTo(x + w / 2 + 3, y);
  c.lineTo(x, foot + 3);
  c.lineTo(x - w / 2 - 3, y);
  c.closePath();
  c.fillStyle = gold(c, x - w, top, x + w, foot);
  c.fill();
  c.restore();
  c.lineWidth = 0.9;
  c.strokeStyle = GOLD_LINE;
  c.stroke();
  const facets: [number, number, number, number, string][] = [
    [-1, -1, 0, 0, '#fff2c0'], [1, -1, 0, 0, '#ffc44a'], [1, 1, 0, 0, '#c07010'], [-1, 1, 0, 0, '#e8961e'],
  ];
  for (const [sx, sy, , , color] of facets) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (sx * w) / 2, y);
    c.lineTo(x, y + (sy * h) / 2);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  c.beginPath();
  c.moveTo(x, top);
  c.lineTo(x + w / 2, y);
  c.lineTo(x, foot);
  c.lineTo(x - w / 2, y);
  c.closePath();
  c.lineWidth = 0.8;
  c.strokeStyle = 'rgba(80, 40, 0, .8)';
  c.stroke();
  c.beginPath();
  c.arc(x - w * 0.14, y - h * 0.2, 1.4, 0, Math.PI * 2);
  c.fillStyle = 'rgba(255,255,255,.9)';
  c.fill();
}

/** The jewel under the skill bar, `KEEL` in size: a small gem on a gold leaf either side, over the tray's foot. */
export function paintKeel(): Paint {
  return (c, scale) => {
    const { w, h } = KEEL;
    const x = w / 2;
    const y = h / 2;
    for (const dir of [-1, 1]) {
      c.beginPath();
      c.moveTo(x + dir * 5, y);
      c.quadraticCurveTo(x + dir * 12, y - 5, x + dir * 19, y);
      c.quadraticCurveTo(x + dir * 12, y + 5, x + dir * 5, y);
      c.fillStyle = gold(c, x, y - 5, x + dir * 19, y + 5);
      c.fill();
      c.lineWidth = 0.8;
      c.strokeStyle = GOLD_LINE;
      c.stroke();
    }
    gem(c, x, y, 10, 13, scale);
  };
}

/** A slot's bevel, `BEVEL` square: a band of gold round the slot's hole cut as four faces (its top lit, its sides
 *  between, its foot shaded: a frame's mitred bevel), a dark line either side of it, a stud at each corner (the
 *  slot's own face is drawn over its middle). */
export function paintBevel(): Paint {
  return (c) => {
    const s = BEVEL;
    const [a, b] = [1.2, 1.2 + BAND];
    c.beginPath();
    c.roundRect(0, 0, s, s, 4);
    c.fillStyle = GOLD_LINE;
    c.fill();
    // (each face: its corners, its gradient's line from the frame's edge to the hole's, its light and its shade)
    const faces: [number[], number[], string, string][] = [
      [[a, a, s - a, a, s - b, b, b, b], [0, a, 0, b], '#fff0b8', '#dcae5c'],
      [[a, a, b, b, b, s - b, a, s - a], [a, 0, b, 0], '#e8c074', '#b98a40'],
      [[s - a, a, s - a, s - a, s - b, s - b, s - b, b], [s - a, 0, s - b, 0], '#a87a38', '#7a5424'],
      [[a, s - a, b, s - b, s - b, s - b, s - a, s - a], [0, s - a, 0, s - b], '#8a6028', '#553714'],
    ];
    for (const [p, line, light, shade] of faces) {
      const face = c.createLinearGradient(line[0], line[1], line[2], line[3]);
      face.addColorStop(0, light);
      face.addColorStop(1, shade);
      c.beginPath();
      c.moveTo(p[0], p[1]);
      c.lineTo(p[2], p[3]);
      c.lineTo(p[4], p[5]);
      c.lineTo(p[6], p[7]);
      c.closePath();
      c.fillStyle = face;
      c.fill();
    }
    // (the mitres' lines at the corners, and the dark lip round the hole)
    c.beginPath();
    for (const [x, y, dx, dy] of [[a, a, 1, 1], [s - a, a, -1, 1], [s - a, s - a, -1, -1], [a, s - a, 1, -1]]) {
      c.moveTo(x, y);
      c.lineTo(x + dx * BAND, y + dy * BAND);
    }
    c.lineWidth = 0.6;
    c.strokeStyle = 'rgba(40, 20, 2, .55)';
    c.stroke();
    c.lineWidth = 1;
    c.strokeStyle = '#120b04';
    c.strokeRect(b - 0.5, b - 0.5, s - b * 2 + 1, s - b * 2 + 1);
    for (const [x, y] of [[3.6, 3.6], [s - 3.6, 3.6], [s - 3.6, s - 3.6], [3.6, s - 3.6]]) stud(c, x, y, 2.2);
  };
}
