// A mouse peeks into either side. A click pins it open for reading, or for
// choosing on a touchscreen where there's no hover. Keep the hit area fixed
// as the contents unfold so the pointer can cross from the badge to its list.
import { sfx } from '../core/audio';

const badges = [
  { side: '#war-reward', button: '#war-reward', open: 'war-gift' },
  { side: '.vc-field', button: '#war-feature', open: 'war-west' },
  { side: '#war-board', button: '#war-record', open: 'war-east' },
];
const card = () => document.getElementById('vcard')!;

function inspect(on: boolean): void {
  const button = document.getElementById('war-inspect')!;
  card().classList.toggle('war-inspecting', on);
  button.setAttribute('aria-pressed', String(on));
  button.textContent = on ? 'Show controls' : 'View map';
}

function expand(badge: typeof badges[number], open: boolean, pin = false): void {
  if (open && badge.open !== 'war-west') {
    // The reward tip and the times share the same space on a short screen.
    for (const other of badges) {
      if (other !== badge && other.open !== 'war-west' && card().classList.contains(other.open)) expand(other, false);
    }
  }
  const button = document.querySelector(badge.button)!;
  card().classList.toggle(badge.open, open);
  button.classList.toggle('pinned', pin);
  button.setAttribute('aria-expanded', String(open));
}

export function resetBadges(): void {
  inspect(false);
  for (const badge of badges) expand(badge, false);
}

export function bindBadges(): void {
  for (const badge of badges) {
    const side = document.querySelector<HTMLElement>(badge.side)!;
    const button = document.querySelector<HTMLButtonElement>(badge.button)!;
    const pinned = () => button.classList.contains('pinned');
    const enabled = () => card().dataset.mode !== 'custom'
      && (badge.open !== 'war-west' || card().dataset.mode === 'challenge');
    button.onpointerenter = (e) => {
      if (e.pointerType === 'mouse' && !pinned() && enabled()) expand(badge, true);
    };
    side.onpointerleave = (e) => {
      if (e.pointerType === 'mouse' && !pinned()) expand(badge, false);
    };
    button.onclick = () => {
      if (!enabled()) return;
      sfx.click();
      const pin = !pinned();
      expand(badge, pin, pin);
    };
  }
  document.getElementById('war-inspect')!.onclick = () => {
    sfx.click();
    inspect(!card().classList.contains('war-inspecting'));
  };
  card().addEventListener('pointerdown', (e) => {
    if (card().dataset.war !== 'on' || !(e.target instanceof Element)) return;
    if (!e.target.closest('.vc-window, #war-modes, #war-reward')) {
      for (const badge of badges) expand(badge, false);
    }
  });
}
