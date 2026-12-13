// The stand takes drags and pinches only while inspecting. The card keeps its buttons and scrolling.
import { overPanels } from '../../../core/input';

/** Match the Homestead's quarter turn per 120 CSS pixels. A second finger changes the lens instead. */
export function bindInspection(turn: (radians: number) => void, zoom: (factor: number) => void): () => void {
  const active = new AbortController();
  const options = { capture: true, signal: active.signal };
  const held = new Map<number, PointerEvent>();
  const onView = (e: MouseEvent): boolean =>
    e.target instanceof HTMLCanvasElement && !overPanels.at(e.clientX, e.clientY);

  window.addEventListener('wheel', e => {
    if (!onView(e) || !e.deltaY) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    zoom(Math.exp(-Math.max(-240, Math.min(240, pixels)) / 620));
  }, { ...options, passive: false });
  window.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !onView(e)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
    held.set(e.pointerId, e);
  }, options);
  window.addEventListener('pointermove', e => {
    const old = held.get(e.pointerId);
    if (!old) return;
    if (!(e.buttons & 1)) {
      held.delete(e.pointerId);
      return;
    }
    e.stopImmediatePropagation();
    held.set(e.pointerId, e);
    if (held.size === 1) turn((e.clientX - old.clientX) * Math.PI / 240);
    if (held.size === 2) {
      const other = [...held.values()].find(p => p !== e)!;
      const gap = (p: PointerEvent) => Math.max(12, Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY));
      zoom(gap(e) / gap(old));
    }
  }, options);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    window.addEventListener(type, e => {
      if (type === 'lostpointercapture' && e.pointerType === 'mouse') return;
      if (held.delete(e.pointerId)) e.stopImmediatePropagation();
    }, options);
  }
  window.addEventListener('blur', () => held.clear(), options);
  return () => active.abort();
}
