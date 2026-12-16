// A marker over where a held skill lands: the skill's painted icon in a gilt ring with an arrow under it pointing
// down at the spot, floating over it (from play, of Hailfletch's area flat on the floor: "maybe we need a ray from
// sky, to mark the location where I'm casting, otherwise I have no idea... like a marker... stylized to show an
// arrow and a skill icon above it"). A label of the world's overlay (ui/overlay), drawn over the frame: it compiles
// nothing and lights nothing, so it adds no glare to the frame however bright the scene.
import { anchorLabel, removeLabel } from '../ui/floaters';
import { ORDER, type Label, type LabelArt } from '../ui/overlay/layer';
import { artBaked, skillArt } from '../ui/skillArt';
import { reducedMotion } from '../ui/kit/motion';
import { groundHeight } from '../world/ground';
import type { SkillDef } from '../types';

/** how high over the floor the arrow's point floats (m): about a foe's head, its arrow
 *  close over the spot */
const FLOAT = 1.5;
/** how it bobs while the skill is held (from play: "skill icon need to be animating up/down... while I'm casting the
 *  skil, not fixed"): how far up and down (m) and how often (a second; slow, well under the 1.5 a second anything that
 *  moves on the screen is held to), still under reduced motion */
const BOB = 0.18;
const BOB_HZ = 0.9;

/** whether it bobs (`lab marker --canary` stills it, which its measure must catch) */
export const MARKER = { bobs: true };

/** the markers shown now, by their labels (`lab marker` reads where each is drawn) */
const shown = new Set<Label>();
export const markersShown = (): readonly Label[] => [...shown];
/** the icon's size and the arrow's length under it (px of the HUD's reference layout) */
const ICON = 40;
const ARROW = 20;
/** the ring round the icon, and the room round the whole for its shadow (px) */
const RING = 3;
const PAD = 6;

/** The marker's art: the icon in its ring, the arrow under it in `colour`, its point the label's anchor. */
function markerArt(def: SkillDef, colour: string): LabelArt {
  const url = skillArt(def);
  const w = ICON + PAD * 2, mid = w / 2, r = ICON / 2;
  const iconMid = PAD + r, tip = PAD + ICON + RING + ARROW;
  return {
    w, h: tip + PAD,
    anchor: { x: mid, y: tip },
    paint(c, scale) {
      c.save();
      c.shadowColor = '#000c';
      c.shadowBlur = 4 * scale;
      c.shadowOffsetY = 1.5 * scale;
      // the arrow: a chevron's head pointing down at the spot, its shaft up to the ring
      c.beginPath();
      c.moveTo(mid - 3, iconMid + r + RING);
      c.lineTo(mid + 3, iconMid + r + RING);
      c.lineTo(mid + 3, tip - 9);
      c.lineTo(mid + 9, tip - 9);
      c.lineTo(mid, tip);
      c.lineTo(mid - 9, tip - 9);
      c.lineTo(mid - 3, tip - 9);
      c.closePath();
      c.fillStyle = colour;
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = '#2a1d0c';
      c.lineWidth = 1;
      c.stroke();
      // the ring: gilt, the icon inside it
      c.beginPath();
      c.arc(mid, iconMid, r + RING, 0, Math.PI * 2);
      c.fillStyle = '#e8c27a';
      c.fill();
      c.beginPath();
      c.arc(mid, iconMid, r, 0, Math.PI * 2);
      c.fillStyle = '#14100b';
      c.fill();
      c.clip();
      const icon = url ? artBaked(url) : undefined;
      if (icon) c.drawImage(icon, mid - r, iconMid - r, ICON, ICON);
      c.restore();
    },
  };
}

/** The marker of `def`'s spot, its arrow in `colour` (a CSS colour): `set(x, z, alpha, dt)` places it over (x, z)
 *  each frame, at `alpha` (0 hides it), bobbing by the game's `dt`; `dispose` takes it away. */
export function castMarker(def: SkillDef, colour: string) {
  let at: { x: number; y: number; z: number } | null = null;
  let time = 0;
  const label = anchorLabel(ORDER.marker, () => at);
  label.show(markerArt(def, colour));
  shown.add(label);
  return {
    set(x: number, z: number, alpha: number, dt: number): void {
      label.alpha = alpha;
      time += dt;
      const bob = reducedMotion() || !MARKER.bobs ? 0 : BOB * Math.sin(time * BOB_HZ * Math.PI * 2);
      at = alpha > 0 ? { x, y: groundHeight(x, z) + FLOAT + bob, z } : null;
    },
    dispose(): void {
      shown.delete(label);
      removeLabel(label);
    },
  };
}
