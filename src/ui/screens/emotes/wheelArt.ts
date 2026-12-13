// The emote wheel's brass bezel and five recessed sectors, drawn by the kit at the wheel's scale.
// One picture per selection. The sectors, keys and pointer all use the same angles.
import { EMOTES } from '../../../data/emotes';
import type { Painted } from '../../kit/sheet';

const STEP = 2 * Math.PI / EMOTES.length;
export const sliceAngle = (i: number): number => i * STEP - Math.PI / 2;
export const HUB_SHARE = 0.165;

/** In a 400 unit square, with the origin at the centre. */
function draw(c: CanvasRenderingContext2D, pick: number): void {
  const brass = c.createLinearGradient(-90, -180, 90, 180);
  for (const [t, colour] of [[0, '#ffedb7'], [.18, '#b88949'], [.35, '#6c4221'], [.56, '#f9d894'],
    [.74, '#956132'], [.9, '#563019'], [1, '#d4a362']] as const) brass.addColorStop(t, colour);
  const face = c.createRadialGradient(0, 0, 60, 0, 0, 182);
  face.addColorStop(0, '#0b0a10');
  face.addColorStop(.55, '#282327');
  face.addColorStop(1, '#100e13');
  const lit = c.createRadialGradient(0, 0, 67, 0, 0, 182);
  lit.addColorStop(0, '#603115');
  lit.addColorStop(.55, '#aa6424');
  lit.addColorStop(1, '#5d3012');
  function circle(r: number, colour: string | CanvasGradient, width = 0): void {
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    if (width) { c.lineWidth = width; c.strokeStyle = colour; c.stroke(); }
    else { c.fillStyle = colour; c.fill(); }
  }
  function diamond(y: number, w: number, h: number, colour: string): void {
    c.beginPath();
    c.moveTo(0, y - h); c.lineTo(w, y); c.lineTo(0, y + h); c.lineTo(-w, y);
    c.closePath();
    c.fillStyle = colour; c.fill();
  }
  circle(198, '#100b0b');
  circle(190, brass, 13);
  circle(193, '#492918', 2);
  circle(189, '#21130c', 5);
  circle(184, '#f2c782', 1);
  circle(181, face);
  for (let i = 0; i < EMOTES.length; i++) {
    c.save();
    c.rotate(i * STEP);
    if (pick === i) {
      const start = -Math.PI / 2 - STEP / 2, end = start + STEP;
      c.beginPath();
      c.arc(0, 0, 181, start, end);
      c.arc(0, 0, 67, end, start, true);
      c.closePath();
      c.fillStyle = lit; c.fill();
      c.strokeStyle = '#ffda87'; c.lineWidth = 2; c.stroke();
      c.shadowBlur = 8; c.shadowColor = '#ffc056';
      diamond(-77, 5, 8, '#fff4b9');
      c.shadowBlur = 0;
    }
    // Recessed key settings and the pointed brass dividers at the seams.
    c.save();
    c.translate(0, -174);
    circle(13, '#160e0c'); circle(11, pick === i ? '#ffecae' : '#b88b51', 1.5);
    c.restore();
    c.rotate(STEP / 2);
    c.fillStyle = '#090708'; c.fillRect(-2, -183, 4, 115);
    c.fillStyle = '#946c3d'; c.fillRect(-.75, -184, 1.5, 115);
    diamond(-174, 7, 22, '#553318'); diamond(-174, 5, 19, '#e8bd73');
    diamond(-174, 3, 12, '#895127');
    diamond(-189, 8, 9, '#261506'); diamond(-189, 5, 6, '#ffe1a0');
    diamond(-188, 3, 4, '#885224');
    c.restore();
  }
  const hub = c.createRadialGradient(0, -16, 1, 0, 0, 65);
  hub.addColorStop(0, '#30212a'); hub.addColorStop(1, '#0d0a0f');
  circle(66, hub); circle(66, brass, 5); circle(60, '#8c693e', 1);
  for (const y of [-35, 35]) {
    c.fillStyle = '#946c3d'; c.fillRect(-24, y, 48, 1);
    diamond(y, 9, 4, '#e1b564'); diamond(y, 5, 2, '#472610');
  }
}

/** The engine caches these pictures by selection. */
export function wheelArt(element: Element, w: number, h: number): Painted {
  const pick = Number((element as HTMLElement).dataset.pick);
  return {
    key: `emote wheel ${pick}`,
    paint: (c) => {
      c.save();
      c.translate(w / 2, h / 2);
      c.scale(w / 400, h / 400);
      draw(c, pick);
      c.restore();
    },
  };
}
