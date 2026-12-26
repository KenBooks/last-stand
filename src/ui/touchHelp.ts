// The Controls tab and notice board show the same thumb positions and skill art as the touch HUD.
import { G } from '../state';
import { SKILL_KEYS } from '../loot/loadout';
import { makeSkillSlot } from './hud';

const stick = `<div class="thumb-stick" aria-hidden="true">
  <svg viewBox="0 0 144 144" fill="none" stroke="currentColor">
    <circle cx="72" cy="72" r="53" opacity=".7"/>
    <circle cx="72" cy="72" r="48" stroke-dasharray="1 5.28" stroke-width="3" opacity=".5"/>
    <circle cx="72" cy="72" r="30" opacity=".3"/>
    <path fill="currentColor" stroke="none" d="M72 3l7 11-7-3-7 3zM72 141l7-11-7 3-7-3zM3 72l11-7-3 7 3 7zM141 72l-11-7 3 7-3 7z"/>
    <path d="M64 80l21-21" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 6"/>
  </svg>
</div>`;

const camera = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M2 7h5l2-3h6l2 3h5v13H2z"/><circle cx="12" cy="13" r="4"/>
</svg>`;
const target = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1"/>
</svg>`;

export function touchHelp(): HTMLElement {
  const main = G.player.skillAt('mouse0')?.def;
  const action = !main ? 'Assign a skill to the large button.' : main.draw ? 'Hold to draw. Release to shoot.'
    : main.aimed ? 'Hold to aim. Release to cast.' : main.channel ? 'Hold to channel.' : 'Hold to repeat.';
  const village = G.mode === 'menu';
  const guide = document.createElement('div');
  guide.className = 'thumb-guide';
  guide.innerHTML = `
    <div class="thumb-move">
      ${stick}
      <div><strong>Move</strong>Drag on the left half of the screen. Lift to stop.</div>
    </div>
    <div class="thumb-attack">
      <div><strong>${main?.name ?? 'Unbound'}</strong>${action}</div>
      <div class="thumb-skills" aria-hidden="true"></div>
    </div>
    <div class="thumb-gestures">
      <strong>${camera} Camera</strong>
      <div><b>Tap the camera</b> to change view.</div>
      <div><b>Pinch</b> to zoom. <b>Twist</b> to turn.</div>
      <div><b>Drag</b> to look around in close views.</div>
    </div>
    <div class="thumb-gestures">
      <strong>${target} Skills</strong>
      <div><b>Tap</b> to target the nearest foe.</div>
      <div><b>Drag</b> to aim. <b>Release</b> to cast.</div>
      <div><b>Hold</b> to keep channeling.</div>
    </div>
    <div class="thumb-actions">
      ${village ? '<span><b>Use</b> Interact nearby</span><span><b>Bag</b> Inventory</span><span><b>Map</b> Village map</span>'
        : '<span><b>Bank or Continue</b> After each wave</span><span><b>Revive</b> Hold by a fallen ally</span>'}
      <span><b>Pause</b> Open the Guide</span>
    </div>`;
  const buttons = guide.querySelector('.thumb-skills')!;
  for (const key of SKILL_KEYS) {
    const slot = makeSkillSlot(G.player.skillAt(key)?.def ?? null, undefined, 'none');
    slot.classList.add(`tk-${key}`);
    buttons.appendChild(slot);
  }
  return guide;
}
