// The two illustrations respond anywhere inside their panel. A tap plays one cycle,
// leaving the panel finishes the spin or eases the scenery back to centre.
import { now, reducedMotion } from './kit/motion';
import { runsOnTheClock } from './kit/sheetDirty';
import { svgArt } from './kit/svgArt';
import type { Painted } from './kit/sheet';

const SPIN = 1.65;
const PAN = 5.6;
const RETURN = 0.4;
const turns = new WeakMap<Element, { start: number; opened: number; until: number }>();

export function animateEmblem(panel: HTMLElement, icon: HTMLElement, motion: 'spin' | 'pan'): () => void {
  function start(tap: boolean): void {
    if (reducedMotion()) return;
    const time = now(), old = turns.get(icon);
    const until = tap ? time + (motion === 'spin' ? SPIN : PAN) : Infinity;
    if (old && time < old.until && (!tap || motion === 'pan')) {
      // Reverse a partial fade if the pointer comes straight back.
      if (motion === 'pan') old.opened = time - Math.min(time - old.opened, old.until - time, RETURN);
      old.until = until;
      return;
    }
    turns.set(icon, { start: time, opened: time, until });
    // Wake this branch once per start, even if a finger lifts before the next frame.
    icon.classList.toggle('turn-tick');
  }
  panel.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'touch') start(false);
  });
  panel.addEventListener('pointerleave', () => {
    const turn = turns.get(icon);
    if (turn?.until !== Infinity) return;
    const time = now();
    turn.until = motion === 'pan' ? time + Math.min(RETURN, time - turn.opened)
      : turn.start + Math.max(1, Math.ceil((time - turn.start) / SPIN)) * SPIN;
  });
  return () => start(true);
}

function phase(art: Element, period: number): { t: number; strength: number } | null {
  const turn = turns.get(art.parentElement!);
  if (!turn || reducedMotion()) return null;
  const time = now();
  if (time >= turn.until) return null;
  runsOnTheClock();
  // Limit picture uploads independently of the game's refresh rate.
  const elapsed = Math.floor((time - turn.start) * 60) / 60;
  const t = (elapsed % period) / period;
  if (period === SPIN) return { t, strength: 1 };
  // Ease the pan in and out, keeping the foreground in motion at the centre crossing.
  const at = turn.start + elapsed;
  const fade = Math.max(0, Math.min(1, (at - turn.opened) / RETURN, (turn.until - at) / RETURN));
  return { t, strength: fade * fade * (3 - 2 * fade) };
}

/** The edge of a solid gold disc between the projected front and back faces. */
export function paintPendant(art: Element, w: number, h: number): Painted | null {
  const chain = svgArt(art.children[0] as SVGSVGElement);
  const disc = svgArt(art.children[1] as SVGSVGElement);
  const mount = chain.image, face = disc.image;
  if (!mount || !face) return null;
  const t = phase(art, SPIN)?.t ?? 0;
  return { key: `pendant ${disc.key} ${t}`, paint: (c) => {
    c.drawImage(mount, 0, 0, w, h);
    const angle = t * 2 * Math.PI - 0.55 * Math.sin(t * 2 * Math.PI);
    const front = Math.cos(angle), depth = Math.abs(Math.sin(angle)) * 3.4;
    c.save();
    c.scale(w / 104, h / 120);
    c.translate(52, 64);
    if (depth > 0.01) {
      const rim = c.createLinearGradient(0, -40, 0, 40);
      rim.addColorStop(0, '#926228');
      rim.addColorStop(0.32, '#fff4bf');
      rim.addColorStop(0.56, '#d5a24b');
      rim.addColorStop(1, '#6e4018');
      c.fillStyle = rim;
      c.beginPath();
      c.ellipse(depth, 0, Math.abs(front) * 40, 40, 0, -Math.PI / 2, Math.PI / 2);
      c.ellipse(-depth, 0, Math.abs(front) * 40, 40, 0, Math.PI / 2, 1.5 * Math.PI);
      c.fill();
    }
    c.translate(Math.sign(Math.sin(2 * angle)) * depth, 0);
    c.scale(front, 1);
    c.drawImage(face, -52, -64, 104, 120);
    c.restore();
  } };
}

/** A diagonal reflection on the enamel, with sharper highlights on the raised brass rings. */
function polish(c: CanvasRenderingContext2D, w: number, h: number, t: number, strength: number): void {
  // One pass on entry, then another as the scenery swings back.
  const pass = (t * PAN) % (PAN / 2);
  if (pass > 0.96) return;
  const x = 126 * (pass / 0.96 - 0.5);
  c.save();
  c.scale(w / 440, h / 106);
  c.translate(220, 53);
  c.rotate(0.47);
  const shine = c.createLinearGradient(x - 23, 0, x + 23, 0);
  shine.addColorStop(0, 'rgba(255,218,148,0)');
  shine.addColorStop(0.26, 'rgba(255,239,192,0.32)');
  shine.addColorStop(0.36, 'rgba(255,223,157,0.06)');
  shine.addColorStop(0.55, '#fff6cc');
  shine.addColorStop(1, 'rgba(255,227,168,0)');
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 0.32 * strength;
  c.fillStyle = shine;
  c.beginPath();
  c.arc(0, 0, 39, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = strength;
  c.strokeStyle = shine;
  for (const r of [39, 36, 26]) {
    c.lineWidth = r === 39 ? 2.5 : 1.4;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

/** The moon barely moves. The hills pass behind the nearer towers and pines. */
export function paintCrest(art: Element, w: number, h: number): Painted | null {
  const [sky, hills, foreground, seal] = Array.from(art.children, (el) => svgArt(el as SVGSVGElement).image);
  if (!sky || !hills || !foreground || !seal) return null;
  const motion = phase(art, PAN);
  const pan = motion ? Math.sin(motion.t * Math.PI * 2) * motion.strength : 0;
  return { key: `crest ${art.parentElement!.dataset.mark} ${pan} ${motion?.t ?? 0}`, paint: (c) => {
    c.save();
    c.beginPath();
    c.arc(w / 2, h / 2, h / 2, 0, Math.PI * 2);
    c.clip();
    c.save();
    c.scale(w / 440, h / 106);
    c.beginPath();
    c.rect(80, 0, 280, 106);
    c.clip();
    c.drawImage(sky, 40 + pan * 3, 0, 360, 106);
    c.drawImage(hills, 40 + pan * 13, 0, 360, 106);
    c.drawImage(foreground, 40 + pan * 34, 0, 360, 106);
    c.restore();
    c.drawImage(seal, 0, 0, w, h);
    if (motion) polish(c, w, h, motion.t, motion.strength);
    c.restore();
  } };
}
