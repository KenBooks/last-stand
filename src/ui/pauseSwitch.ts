// The brass key travels under the two stationary labels. A drag previews
// its position without changing the setting until the pointer is released.
import { easeOut, now, reducedMotion } from './kit/motion';
import { drawnAt } from './kit/press';
import { runsOnTheClock } from './kit/sheetDirty';

const slides = new WeakMap<Element, { at: number; from: number; to: number }>();
const clamp = (x: number) => Math.max(0, Math.min(1, x));

export function switchPosition(track: Element): number | null {
  if (!track.firstElementChild?.hasAttribute('data-g')) return null;
  const to = track.lastElementChild?.classList.contains('active') ? 1 : 0;
  const held = track.getAttribute('data-slide');
  const motion = slides.get(track);
  const t = now();
  if (held !== null || !motion || reducedMotion()) {
    const from = held === null ? to : Number(held);
    slides.set(track, { at: t, from, to: from });
    return from;
  }
  const u = clamp((t - motion.at) / .19);
  const x = u === 1 ? motion.to : motion.from + (motion.to - motion.from) * easeOut(u);
  if (motion.to !== to) slides.set(track, { at: t, from: x, to });
  if (x !== to) runsOnTheClock();
  return x;
}

export function bindSwitches(menu: HTMLElement): void {
  let cancel: (() => void) | undefined;
  menu.addEventListener('pointerdown', (down) => {
    if (down.button || !(down.target instanceof Element)) return;
    const start = down.target.closest<HTMLButtonElement>('button[data-g]');
    const track = start?.parentElement;
    if (!start || !track || start.disabled) return;
    const box = drawnAt(track);
    if (!box?.w) return;
    cancel?.();
    // The kit forwards release to the original button even beyond the track.
    // A plain click stays entirely with the button's existing handler.
    const move = (event: PointerEvent) => {
      if (event.pointerId !== down.pointerId) return;
      if (Math.abs(event.clientX - down.clientX) < 3 && !track.hasAttribute('data-slide')) return;
      track.setAttribute('data-slide', String(clamp((event.clientX - box.x) * 2 / box.w - .5)));
    };
    const stop = () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointercancel', stop, true);
      window.removeEventListener('blur', stop);
      track.removeEventListener('pointerup', end);
      track.removeAttribute('data-slide');
      cancel = undefined;
    };
    const end = (event: PointerEvent) => {
      if (event.pointerId !== down.pointerId) return;
      move(event);
      const position = track.getAttribute('data-slide');
      stop();
      if (position === null) return;
      const choice = Number(position) < .5 ? track.firstElementChild : track.lastElementChild;
      // A release on the original button gets its normal click after pointerup.
      if (choice instanceof HTMLButtonElement && choice !== start && !choice.classList.contains('active')) choice.click();
    };
    cancel = stop;
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointercancel', stop, true);
    window.addEventListener('blur', stop);
    track.addEventListener('pointerup', end);
  });
}
