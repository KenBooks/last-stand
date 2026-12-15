// Trials' hold prompt. Keep it in the scene's layer when the scene hides other layers.
import { Panel, layer } from './kit/panel';
import { FRAME, FRAME_DARK, HIGHLIGHT, INK, PANEL } from './kit/theme';
import type { TextStyle } from './overlay/paint';
import { input, isDown, spendPress } from '../core/input';
import { safeInsets } from './kit/safeArea';
import { uiScales } from './scale';

export const SKIP_HOLD = 0.9;
const WORDS: TextStyle = {
  face: 'display', size: 15, spacing: 1.5, color: INK, upper: true,
  shadows: [{ x: 0, y: 1, blur: 3, color: '#000' }],
};
const KEY: TextStyle = { face: 'display', size: 15, weight: 700, color: '#1a1206' };

/** Space beside centred subtitles for the longer touch label and the inset. */
export const skipMargin = () => Math.max(safeInsets().right, safeInsets().left) + 300 * uiScales.hud;

/** Only a press begun in this scene can fill the bar. A held interaction key or
 * the tap that brought the scene up must be released before it can skip. */
export function holdToSkip(parent = layer(190), passTouch?: (event: PointerEvent) => boolean) {
  const root = new Panel(parent, {
    position: 'absolute', direction: 'row', alignItems: 'center', gap: 10,
    padding: [8, 16, 10, 10], border: 1,
  }, { fill: PANEL, border: FRAME, radius: 6, hits: false }, 'hud');
  const cap = new Panel(root, {
    width: 26, height: 26, alignItems: 'center', justify: 'center', border: 1,
  }, { fill: [HIGHLIGHT, '#b8913e'], border: FRAME_DARK, radius: 4 });
  const keyText = new Panel(cap);
  const words = new Panel(root);
  const track = new Panel(root, { position: 'absolute', inset: ['auto', 6, 3, 6], height: 3 },
    { fill: 'rgba(255,255,255,.08)', radius: 2 });
  const fill = new Panel(track, { width: '0%', height: '100%' }, { fill: HIGHLIGHT, radius: 2 });
  keyText.say('E', KEY);

  const events = new AbortController();
  const options = { capture: true, signal: events.signal };
  let finger: number | null = null, held = 0, active = true, blocked = isDown('e');
  function reset() {
    finger = null;
    held = 0;
    blocked = isDown('e');
    fill.style({ width: '0%' });
  }
  window.addEventListener('pointerdown', event => {
    if (!active || event.pointerType !== 'touch' || passTouch?.(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    finger ??= event.pointerId;
  }, options);
  function lift(event: PointerEvent) {
    if (finger === event.pointerId) reset();
  }
  window.addEventListener('pointerup', lift, options);
  window.addEventListener('pointercancel', lift, options);
  window.addEventListener('blur', reset, options);

  function update(dt: number) {
    if (!active) return false;
    const safe = safeInsets();
    root.style({ inset: ['auto', 28 + safe.right / uiScales.hud, 28 + safe.bottom / uiScales.hud, 'auto'] });
    cap.show(!input.touchMode);
    const label = input.touchMode ? 'Hold the screen to skip' : 'Hold to skip';
    if (words.said !== label) words.say(label, WORDS);
    const down = isDown('e');
    if (!down) blocked = false;
    spendPress('e');
    held = (down && !blocked) || finger !== null ? held + dt : 0;
    fill.style({ width: `${Math.round(Math.min(1, held / SKIP_HOLD) * 1000) / 10}%` });
    return held >= SKIP_HOLD;
  }
  update(0);
  return {
    root, fill, update,
    show(on: boolean) {
      active = on;
      reset();
      root.show(on);
    },
    close() {
      events.abort();
      root.remove();
    },
  };
}
