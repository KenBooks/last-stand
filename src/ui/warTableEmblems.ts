// The two illustrations respond anywhere inside their panel. A tap plays one cycle,
// and leaving with the mouse finishes the current turn.
import { now, reducedMotion } from './kit/motion';
import { runsOnTheClock } from './kit/sheetDirty';
import { svgArt } from './kit/svgArt';
import type { Painted } from './kit/sheet';

const PERIOD = 1.65;
const turns = new WeakMap<Element, { start: number; until: number }>();

export function animateEmblem(panel: HTMLElement, icon: HTMLElement): () => void {
  function start(tap: boolean): void {
    if (reducedMotion()) return;
    const time = now(), old = turns.get(icon);
    if (!tap && old && time < old.until) {
      old.until = Infinity;
      return;
    }
    turns.set(icon, { start: time, until: tap ? time + PERIOD : Infinity });
    // Wake this branch once per start, even if a finger lifts before the next frame.
    icon.classList.toggle('turn-tick');
  }
  panel.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'touch') start(false);
  });
  panel.addEventListener('pointerleave', () => {
    const turn = turns.get(icon);
    if (turn?.until === Infinity) turn.until = turn.start + Math.max(1, Math.ceil((now() - turn.start) / PERIOD)) * PERIOD;
  });
  return () => start(true);
}

function phase(art: Element): number {
  const turn = turns.get(art.parentElement!);
  if (!turn || reducedMotion()) return 0;
  const time = now();
  if (time >= turn.until) return 0;
  runsOnTheClock();
  // Limit picture uploads independently of the game's refresh rate.
  return Math.floor(((time - turn.start) % PERIOD) * 60) / (PERIOD * 60);
}

/** The edge of a solid gold disc between the projected front and back faces. */
export function paintPendant(art: Element, w: number, h: number): Painted | null {
  const chain = svgArt(art.children[0] as SVGSVGElement);
  const disc = svgArt(art.children[1] as SVGSVGElement);
  const mount = chain.image, face = disc.image;
  if (!mount || !face) return null;
  const t = phase(art);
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

/** A light catches the seal and travels along the engraved line as the crest lifts. */
export function paintCrest(art: Element, w: number, h: number): Painted | null {
  const { image, key } = svgArt(art.firstElementChild as SVGSVGElement);
  if (!image) return null;
  const t = phase(art);
  return { key: `crest ${key} ${t}`, paint: (c) => {
    const rise = Math.sin(t * Math.PI) ** 2;
    c.save();
    c.translate(w / 2, h / 2 - rise * h * 0.026);
    c.scale(1 + 0.025 * rise, 1 + 0.015 * rise);
    c.drawImage(image, -w / 2, -h / 2, w, h);
    if (t) {
      const x = w * (t - 0.5), r = h * 0.31;
      const glint = c.createRadialGradient(x, 0, 0, x, 0, r);
      glint.addColorStop(0, '#fff8d8');
      glint.addColorStop(0.2, 'rgba(255,219,146,.52)');
      glint.addColorStop(1, 'rgba(255,196,80,0)');
      c.fillStyle = glint;
      // Dim the reflection over the central glyph so its silhouette stays legible.
      c.globalAlpha = Math.min(1, rise * 4) * (0.2 + 0.8 * Math.min(1, Math.abs(x) / (h * 0.34)));
      c.fillRect(x - r, -r, 2 * r, 2 * r);
      c.scale(1, 0.08);
      c.fillRect(x - r, -r, 2 * r, 2 * r);
    }
    c.restore();
  } };
}
