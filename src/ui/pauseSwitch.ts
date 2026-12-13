// The brass key travels under the stationary labels. A drag previews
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
    const start = down.target.closest<HTMLButtonElement>('.pb-opts .seg button');
    const track = start?.parentElement;
    if (!start || !track || start.disabled) return;
    // Auto includes the current value. Its cap can be considerably
    // wider than the neighbouring choices. Follow the visible key centres.
    const buttons = Array.from(track.querySelectorAll('button'));
    const boxes = buttons.map(button => drawnAt(button));
    if (buttons.length < 2 || boxes.some(box => !box?.w)) return;
    const centres = boxes.map(box => box!.x + box!.w / 2);
    cancel?.();
    // The kit forwards release to the original button even beyond the track.
    // A plain click stays entirely with the button's existing handler.
    const move = (event: PointerEvent) => {
      if (event.pointerId !== down.pointerId) return;
      if (Math.abs(event.clientX - down.clientX) < 3 && !track.hasAttribute('data-slide')) return;
      let i = 0;
      while (i + 2 < centres.length && event.clientX > centres[i + 1]) i++;
      const fraction = clamp((event.clientX - centres[i]) / Math.max(1, centres[i + 1] - centres[i]));
      track.setAttribute('data-slide', String(i + fraction));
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
      const choice = buttons[Math.round(Number(position))];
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
