// The bottom bar's orbs painted with the canvas (beside `barArt.ts`, its other ornaments): the health's and the
// energy's, each an iron ring in gold bevels and a laurel round a sphere whose liquid stands at the value
// (`bottomBar.ts` cuts it to its level), an emblem of our own in the liquid's hue. Painted in layers (`OrbLayer`),
// once a scale in px of the art, shared by every panel showing them (`picture(..., true)`).
import { GOLD_LINE, gold, goldStroke, stud } from './barArt';

type Paint = (c: CanvasRenderingContext2D, scale: number) => void;

/** the orb's whole box (px of the HUD) and how far its pill tucks under it */
export const ORB = 104;
export const ORB_OVERLAP = 36;

/** An orb's colours: its liquid's light, body and depth. */
interface OrbHue { light: string; body: string; deep: string; dim: string }
export const LIFE_ORB: OrbHue = { light: '#ff9a7c', body: '#c4141c', deep: '#2c0204', dim: '#571318' };
export const ENERGY_ORB: OrbHue = { light: '#a6fff2', body: '#12a596', deep: '#022a28', dim: '#0c4f4a' };

/** The health's emblem: a drop with a leaf's veins in it, filled with `ink`, outlined in `edge` and veined (a shape
 *  alone where `edge` is null: its emboss's light and shade). */
function lifeEmblem(c: CanvasRenderingContext2D, x: number, y: number, s: number, ink: string | CanvasGradient,
  edge: string | null): void {
  c.beginPath();
  c.moveTo(x, y - s);
  c.bezierCurveTo(x + s * 0.2, y - s * 0.45, x + s * 0.72, y - s * 0.05, x + s * 0.72, y + s * 0.38);
  c.arc(x, y + s * 0.38, s * 0.72, 0, Math.PI);
  c.bezierCurveTo(x - s * 0.72, y - s * 0.05, x - s * 0.2, y - s * 0.45, x, y - s);
  c.closePath();
  c.fillStyle = ink;
  c.fill();
  if (!edge) return;
  c.lineWidth = 1.2;
  c.strokeStyle = edge;
  c.stroke();
  // (the veins: one down the drop and two from it)
  c.beginPath();
  c.moveTo(x, y - s * 0.45);
  c.lineTo(x, y + s * 0.8);
  c.moveTo(x, y + s * 0.15);
  c.quadraticCurveTo(x + s * 0.3, y + s * 0.05, x + s * 0.42, y - s * 0.12);
  c.moveTo(x, y + s * 0.45);
  c.quadraticCurveTo(x - s * 0.3, y + s * 0.35, x - s * 0.42, y + s * 0.18);
  c.lineWidth = 1.6;
  c.stroke();
}

/** The energy's emblem: a bolt in a ring, filled with `ink`, outlined in `edge` (a shape alone where it's null). */
function energyEmblem(c: CanvasRenderingContext2D, x: number, y: number, s: number, ink: string | CanvasGradient,
  edge: string | null): void {
  c.beginPath();
  c.arc(x, y, s * 0.86, 0, Math.PI * 2);
  c.arc(x, y, s * 0.7, 0, Math.PI * 2, true);
  c.fillStyle = ink;
  c.fill();
  if (edge) {
    c.lineWidth = 1;
    c.strokeStyle = edge;
    c.stroke();
  }
  c.beginPath();
  c.moveTo(x + s * 0.18, y - s);
  c.lineTo(x - s * 0.48, y + s * 0.12);
  c.lineTo(x - s * 0.02, y + s * 0.12);
  c.lineTo(x - s * 0.2, y + s);
  c.lineTo(x + s * 0.5, y - s * 0.16);
  c.lineTo(x + s * 0.04, y - s * 0.16);
  c.closePath();
  c.fillStyle = ink;
  c.fill();
  if (!edge) return;
  c.lineWidth = 1;
  c.strokeStyle = edge;
  c.stroke();
}

/** how far the laurel round an orb reaches past its iron ring (px) */
export const LEAF_REACH = 9;

/** One gold leaf, its stem at `x`, `y`, pointing at `angle`, `long` long. */
function leaf(c: CanvasRenderingContext2D, x: number, y: number, angle: number, long: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(long * 0.5, -long * 0.32, long, 0);
  c.quadraticCurveTo(long * 0.5, long * 0.32, 0, 0);
  c.fillStyle = gold(c, 0, -long * 0.3, long, long * 0.3);
  c.fill();
  c.lineWidth = 0.7;
  c.strokeStyle = GOLD_LINE;
  c.stroke();
  c.restore();
}

/** A laurel round an orb's iron ring of radius `ring` about `m`: two branches from its foot up either side, their
 *  leaves leaning up along it, a knot where they meet. */
function paintLaurel(c: CanvasRenderingContext2D, m: number, ring: number): void {
  const branch = ring + 1.5;
  const LEAVES = 7;
  for (const side of [-1, 1]) {
    goldStroke(c, () => {
      c.beginPath();
      c.arc(m, m, branch, Math.PI / 2 - side * 0.12, Math.PI / 2 - side * 2.2, side > 0);
    }, 1.4, 0, 0, ORB, ORB);
    for (let i = 0; i < LEAVES; i++) {
      const a = Math.PI / 2 - side * (0.3 + i * 0.27);
      const x = m + Math.cos(a) * branch;
      const y = m + Math.sin(a) * branch;
      // (each leaf leaning along the branch, up and out)
      const along = a - side * Math.PI / 2;
      leaf(c, x, y, along - side * 0.75, 12 - i * 0.7);
    }
  }
  stud(c, m, m + branch + 1, 3);
}

/** the sphere's radius inside an orb's ring, and its foot's height over the orb's box's foot (px of the HUD): the
 *  liquid's level is the sphere's foot plus the value's share of its height (`bottomBar.ts`) */
export const ORB_SPHERE = ORB / 2 - LEAF_REACH - 9;
export const ORB_FOOT = ORB / 2 - ORB_SPHERE;

/** An orb's layers, drawn in this order: its ring (a gold laurel round an iron ring with a gold bevel either side
 *  and four studs), its sphere empty (dark glass), its liquid (lit, cut to the value's level by a panel round it)
 *  and the glass over both (the emblem in gold, the rim's shade, a gleam across its top left; `clear` without the
 *  emblem, for an orb with its value in it). */
export type OrbLayer = 'ring' | 'empty' | 'liquid' | 'glass' | 'clear';

/** A layer's box: the orb's whole (`ORB` square) for its ring, the sphere's alone for the rest, `ORB_FOOT` in
 *  from the orb's corner (a sphere layer painted the orb's size was two thirds empty atlas). */
export const orbLayerSize = (layer: OrbLayer): number => (layer === 'ring' ? ORB : ORB_SPHERE * 2);

/** A layer of an orb in `hue` (the health's emblem for `life`, the energy's else), `orbLayerSize` square. */
export function paintOrb(hue: OrbHue, life: boolean, layer: OrbLayer): Paint {
  return (c, scale) => {
    const m = ORB / 2;
    if (layer !== 'ring') c.translate(-ORB_FOOT, -ORB_FOOT);
    if (layer === 'ring') paintOrbRing(c, scale);
    else if (layer === 'glass' || layer === 'clear') paintOrbGlass(c, life, layer === 'glass');
    else {
      // (lit off its middle to the top left, deep at its edge; the empty sphere a dim glass of the same hue: near
      // black, an orb at 5% read as an empty socket)
      const sphere = c.createRadialGradient(m - 8, m - 10, 2, m, m, ORB_SPHERE);
      const full = layer === 'liquid';
      sphere.addColorStop(0, full ? hue.light : hue.dim);
      sphere.addColorStop(full ? 0.45 : 0.7, full ? hue.body : hue.deep);
      sphere.addColorStop(1, full ? hue.body : '#050404');
      c.beginPath();
      c.arc(m, m, ORB_SPHERE, 0, Math.PI * 2);
      c.fillStyle = sphere;
      c.fill();
      if (full) {
        paintSwirl(c, hue);
        paintFootGlow(c, hue);
      }
    }
  };
}

/** Light gathered at the foot of an orb's liquid, as through glass: a low level is the liquid's lit foot, not its
 *  dark rim (deep at its edge, a quarter of health read as a dead orb with a hairline across it). */
function paintFootGlow(c: CanvasRenderingContext2D, hue: OrbHue): void {
  const m = ORB / 2;
  c.save();
  c.beginPath();
  c.arc(m, m, ORB_SPHERE, 0, Math.PI * 2);
  c.clip();
  const y = m + ORB_SPHERE * 0.85;
  const glow = c.createRadialGradient(m, y, 0, m, y, ORB_SPHERE * 1.1);
  glow.addColorStop(0, hue.light);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalAlpha = 0.6;
  c.fillStyle = glow;
  c.fillRect(0, 0, ORB, ORB);
  c.restore();
}

/** The liquid's swirl in an orb's sphere: soft lights and depths turning round its middle, so it isn't a flat
 *  ball of colour. */
function paintSwirl(c: CanvasRenderingContext2D, hue: OrbHue): void {
  const m = ORB / 2;
  c.save();
  c.beginPath();
  c.arc(m, m, ORB_SPHERE, 0, Math.PI * 2);
  c.clip();
  const blots: [number, number, number, string][] = [
    [0.5, 0.42, 0.5, hue.light], [3.6, 0.5, 0.62, hue.deep], [2.2, 0.55, 0.42, hue.light], [5.3, 0.3, 0.4, hue.deep],
  ];
  for (const [angle, out, size, color] of blots) {
    const x = m + Math.cos(angle) * ORB_SPHERE * out;
    const y = m + Math.sin(angle) * ORB_SPHERE * out;
    const blot = c.createRadialGradient(x, y, 0, x, y, ORB_SPHERE * size);
    blot.addColorStop(0, color);
    blot.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = 0.3;
    c.fillStyle = blot;
    c.fillRect(0, 0, ORB, ORB);
  }
  c.restore();
}

/** An orb's ring, its shadow on the plate under it and its laurel over its outer edge. */
function paintOrbRing(c: CanvasRenderingContext2D, scale: number): void {
  const m = ORB / 2;
  const outer = m - LEAF_REACH;
  const inner = ORB_SPHERE;
  c.save();
  c.shadowColor = 'rgba(0,0,0,.8)';
  c.shadowBlur = 8 * scale;
  c.shadowOffsetY = 3 * scale;
  c.beginPath();
  c.arc(m, m, outer, 0, Math.PI * 2);
  const iron = c.createLinearGradient(0, 0, 0, ORB);
  iron.addColorStop(0, '#4a4038');
  iron.addColorStop(1, '#14100d');
  c.fillStyle = iron;
  c.fill();
  c.restore();
  // (the bevels: gold rings at the iron's outer and inner edge)
  for (const [r, w] of [[outer - 1, 2.4], [inner + 1.2, 2]] as const) {
    goldStroke(c, () => {
      c.beginPath();
      c.arc(m, m, r, 0, Math.PI * 2);
    }, w, 0, 0, ORB, ORB);
  }
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const r = (outer + inner) / 2 + 0.5;
    stud(c, m + Math.cos(a) * r, m + Math.sin(a) * r, 2.6);
  }
  paintLaurel(c, m, outer);
}

/** The glass over an orb's sphere: its emblem in the liquid's hue, embossed, the rim's
 *  shade and the gleam. */
function paintOrbGlass(c: CanvasRenderingContext2D, life: boolean, withEmblem: boolean): void {
  const m = ORB / 2;
  const inner = ORB_SPHERE;
  c.save();
  c.beginPath();
  c.arc(m, m, inner, 0, Math.PI * 2);
  c.clip();
  const emblem = (dx: number, dy: number, ink: string | CanvasGradient, edge: string | null): void => {
    if (life) lifeEmblem(c, m + dx, m + 1 + dy, inner * 0.56, ink, edge);
    else energyEmblem(c, m + dx, m + dy, inner * 0.6, ink, edge);
  };
  if (withEmblem) {
    // (in the liquid's own hue: the health's cut into it, dark with a lit lower edge; the energy's raised, light
    // with a shade under it)
    if (life) {
      emblem(0.7, 1.2, 'rgba(255,196,176,.42)', null);
      emblem(0, 0, 'rgba(74,0,8,.78)', 'rgba(26,0,2,.7)');
    } else {
      emblem(0, 1.4, 'rgba(0,30,28,.65)', null);
      emblem(0, 0, 'rgba(208,255,248,.8)', 'rgba(0,58,54,.75)');
    }
  }
  const rim = c.createRadialGradient(m, m, inner * 0.78, m, m, inner);
  rim.addColorStop(0, 'rgba(0,0,0,0)');
  rim.addColorStop(1, 'rgba(0,0,0,.4)');
  c.fillStyle = rim;
  c.fillRect(0, 0, ORB, ORB);
  const gleam = c.createLinearGradient(0, m - inner, 0, m);
  gleam.addColorStop(0, 'rgba(255,255,255,.5)');
  gleam.addColorStop(1, 'rgba(255,255,255,0)');
  c.beginPath();
  c.ellipse(m - 5, m - inner * 0.48, inner * 0.62, inner * 0.36, -0.35, 0, Math.PI * 2);
  c.fillStyle = gleam;
  c.fill();
  c.restore();
}
