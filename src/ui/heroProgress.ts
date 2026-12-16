// The hall's loading bars. Two static impressions of the posed character share a plinth.
// Only the clip moves as the model is built, so progress never paints a new atlas tile.
import { CLASSES } from '../data/classes/index';
import { HERO_CONTOURS } from './heroContours';
import { uiScales } from './scale';
import { alpha, mix } from './kit/theme';
import type { Painted, Sheet } from './kit/sheetRules';

const forms = new Map<string, HTMLElement>();
// The plinth's origin in a tile large enough for all three poses. Two metres project to 512 units.
const W = 304, H = 512, FOOT = 476;

/** The hero's projected head and feet follow the camera through swipes, resizes and focus changes. */
export function placeSilhouette(id: string, share: number, at: { x: number; top: number; bottom: number } | null): void {
  let form = forms.get(id);
  if (!at || at.bottom <= at.top) {
    form?.classList.add('hidden');
    return;
  }
  if (!form) {
    form = document.createElement('div');
    form.className = 'hs-form kit-mirror';
    form.dataset.c = id;
    form.setAttribute('aria-hidden', 'true');
    form.innerHTML = '<div class="hs-level"><div class="hs-light"></div></div>';
    document.querySelector('#heroes .hs-shade')!.after(form);
    forms.set(id, form);
  }
  form.classList.remove('hidden');
  form.style.setProperty('--x', at.x.toFixed(1));
  form.style.setProperty('--y', at.top.toFixed(1));
  form.style.setProperty('--h', (at.bottom - at.top).toFixed(1));
  form.style.setProperty('--fill', share.toFixed(3));
}

function bounds(element: Element) {
  const form = element.closest<HTMLElement>('.hs-form')!;
  const value = (name: string) => Number(form.style.getPropertyValue(name));
  const h = value('--h') / uiScales.ui, width = h * W / H;
  return { width, h, left: value('--x') / uiScales.ui - width / 2,
    top: value('--y') / uiScales.ui + h * (1 - FOOT / H), share: value('--fill') };
}

/** Draw the projected contour as a single silhouette, including the holes between the limbs. */
function impression(element: Element): Painted {
  const id = element.closest<HTMLElement>('.hs-form')!.dataset.c!;
  const lit = element.classList.contains('hs-light'), colour = CLASSES[id].accent;
  return {
    key: `hall silhouette ${id} ${lit}`, size: [W, H], shared: true,
    paint: c => {
      const outline = new Path2D(HERO_CONTOURS[id]);
      c.save();
      c.translate(W / 2, FOOT);
      const ink = c.createLinearGradient(0, -FOOT, 0, H - FOOT);
      ink.addColorStop(0, lit ? '#fff7d5' : mix(colour, 0.19, '#13111c'));
      ink.addColorStop(0.52, lit ? colour : '#161622');
      ink.addColorStop(1, lit ? mix(colour, 0.43, '#321d1f') : '#090912');
      c.fillStyle = ink;
      c.lineJoin = 'round';
      c.strokeStyle = lit ? '#fff2c0' : alpha(colour, 0.85);
      c.lineWidth = lit ? 2.4 : 1.8;
      c.shadowColor = alpha(colour, 0.5);
      c.shadowBlur = 7;
      c.stroke(outline);
      c.shadowBlur = 0;
      c.fill(outline, 'evenodd');
      c.restore();
    },
  };
}

export const HERO_PROGRESS: Sheet = [
  { at: '.hs-form', hits: false, box: el => {
    const { top, left, width, h } = bounds(el);
    return { position: 'absolute', inset: [top, 'auto', 'auto', left], width, height: h };
  }, paint: impression },
  { at: '.hs-level', hits: false, box: el => {
    const { width, h, share } = bounds(el);
    return { position: 'absolute', inset: ['auto', 0, 0, 0], overflow: 'hidden', width, height: h * share };
  } },
  { at: '.hs-light', hits: false, box: el => {
    const { width, h } = bounds(el);
    return { position: 'absolute', inset: ['auto', 0, 0, 0], width, height: h };
  }, paint: impression },
];
