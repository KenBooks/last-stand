// Run this state alone on a fresh boot to count first-frame work. A hidden
// tab must not delay Controls or move its footer while being prepared.
import { kitSent } from '../../../../src/ui/kit/kitCounts';
import { drawnFor } from '../../../../src/ui/kit/press';
import { boxOf, middleOf } from '../lab';
import { closePause, openPause } from '../uiPause';
import { caught, type Steps } from '../uiKit';

const missing = { name: 'missing first tab', what: 'Controls invisible on opening' };
const footer = () => document.querySelector('#pause .pb-build')!;
const first = () => document.querySelector('#pause [data-pause-tab="controls"]')!;
let sent = 0, top = 0, ready = false;
const STATE: Steps = {
  order: 398,
  async open(lab) {
    const before = kitSent();
    openPause('controls', false);
    await lab.step(1);
    sent = kitSent() - before;
    top = boxOf(footer()).top;
    ready = !!drawnFor(first())?.seen && boxOf(first()).width > 0;
  },
  close: closePause,
  async check(canary, lab) {
    const problems: string[] = [];
    if (canary) drawnFor(first())!.show(false);
    if (!ready || !drawnFor(first())?.seen) problems.push(missing.name);
    if (canary) drawnFor(first())!.show(true);
    if (Math.abs(boxOf(footer()).top - top) > 1) problems.push('footer moved after first frame');
    const key = document.querySelector('#pause .kb-key.on.art');
    if (key && boxOf(key).width > 0 && !document.body.classList.contains('touch')) {
      const lit = () => drawnFor(key)?.inside.some(p => p.said.includes('warm-') && p.seen);
      await lab.mouseTo(middleOf(key));
      await lab.step(12);
      if (!lit()) problems.push('keyboard hover missing');
      await lab.mouseTo({ x: 2, y: 2 });
      await lab.step(11);
      if (lit()) problems.push('keyboard hover stuck');
    }
    return { lines: ['  first pause frame sent ' + sent + ' panels'], problems };
  },
  canary: caught(missing),
};
export default STATE;
