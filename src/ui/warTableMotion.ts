// The card stands at the foot of the screen. Lay out the incoming page once at its final
// width and reveal it through a moving window so the columns don't wrap as the frame grows.
import type { WarMode } from '../game/warTable';
import { SHORT, SHORT_OR_UPRIGHT } from './controlsSheet';
import { along, easeInOut, now, reducedMotion } from './kit/motion';
import { drawnFor } from './kit/press';
import { runsOnTheClock } from './kit/sheetDirty';
import { uiScales } from './scale';

export const large = (): boolean => !SHORT() && innerWidth / uiScales.ui >= 1360;
let resize: { at: number; w: number; h: number } | null = null;

/** A second switch mid-animation starts at the frame the player actually sees. */
export function switchWarTab(card: HTMLElement, mode: WarMode): void {
  // The two timed tabs share a layout. Keep the frame and its cached sheet rules intact
  // between them, even if a resize from another tab is still finishing.
  const layout = mode === 'survival' || mode === 'gauntlet' ? 'timed' : mode;
  if (card.dataset.mode === layout) return;
  resize = null;
  if (card.dataset.mode && !reducedMotion()) {
    const frame = drawnFor(card)?.rect(), body = drawnFor(card.querySelector('.vc-window')!)?.rect();
    if (frame && body) resize = { at: now(), w: frame.w / uiScales.ui, h: body.h / uiScales.ui };
  }
  card.dataset.mode = layout;
}

function progress(): number {
  if (!resize || reducedMotion()) return 1;
  const t = along(resize.at, 0.24);
  if (t < 1) runsOnTheClock();
  return easeInOut(t);
}

function width(card: Element): number {
  const mode = card.getAttribute('data-mode');
  const goal = mode === 'challenge' ? (large() ? 1360 : 1240) : mode === 'custom' ? 1100 : 1020;
  return Math.min(goal, innerWidth / uiScales.ui - 24);
}

export function frameWidth(card: Element): number {
  const goal = width(card), t = progress();
  return resize && t < 1 ? resize.w + (goal - resize.w) * t : goal;
}

export function bodyWidth(body: Element): number {
  return width(body.closest('#vcard')!) - (SHORT_OR_UPRIGHT() ? 36 : 60);
}

/** The body keeps its own natural height (including the scroll limit on small screens). */
export function windowHeight(view: Element): number | 'auto' {
  const t = progress();
  if (!resize || t === 1) return 'auto';
  const body = drawnFor(view.firstElementChild!)?.rect();
  return body ? resize.h + (body.h / uiScales.ui - resize.h) * t : resize.h;
}

export const tabOpacity = (): number => 0.08 + 0.92 * progress();
