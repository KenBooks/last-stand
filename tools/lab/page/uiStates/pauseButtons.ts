// The browser spy announces fullscreen changes without taking over
// the desktop. Compare the two label boxes, including the longer Exit text.
import { drawnFor } from '../../../../src/ui/kit/press';
import { boxOf, middleOf, realWait } from '../lab';
import { FullStateSpy } from '../uiFullScreen';
import { closePause, openPause } from '../uiPause';
import { caught, type Steps } from '../uiKit';

const failed = { name: 'button hover snapped', what: 'no intermediate hover light' };
const full = () => document.getElementById('btn-fullscreen')!;
const photo = () => document.getElementById('btn-photo')!;
const light = (el: Element) => {
  const mark = drawnFor(el)?.inside.find(p => p.said.startsWith('mark warm-') && p.seen);
  return mark ? Number(mark.said.split(' ')[1].split('-')[2]) : 0;
};
const layout = () => [full(), photo()].flatMap(button => {
  const box = boxOf(button);
  const words = drawnFor(button)?.inside.find(p => p.said && !p.said.startsWith('painted '))?.rect();
  return [box.x, box.width, box.height, (words?.x ?? 0) - box.x];
});
const STATE: Steps = {
  order: 413,
  inRun: true,
  open: () => openPause('settings', false),
  close: closePause,
  async check(canary, lab) {
    const lines: string[] = [], problems: string[] = [];
    if (!boxOf(full()).width || boxOf(full()).bottom > boxOf(document.querySelector('#pause .pb-pages')!).bottom) {
      return { lines: ['  fullscreen control unavailable or below the fold'], problems };
    }
    const before = layout();
    const spy = new FullStateSpy();
    try {
      spy.change(document.documentElement);
      await realWait(10);
      await lab.step(6);
      const during = layout();
      if (full().textContent !== 'Exit fullscreen') problems.push('missing exit label');
      spy.change(null);
      await realWait(10);
      await lab.step(6);
      const after = layout();
      const shift = Math.max(...before.map((x, i) => Math.max(Math.abs(x - during[i]), Math.abs(x - after[i]))));
      lines.push('  fullscreen controls moved ' + shift + ' px');
      if (shift > 1) problems.push('fullscreen controls moved');
      await lab.mouseTo({ x: 1, y: 1 });
      await lab.step(3);
      await lab.reduceMotion(canary);
      await lab.mouseTo(middleOf(full()));
      await lab.step(4);
      const part = light(full());
      await lab.step(14);
      const lit = light(full());
      await lab.mouseTo({ x: 1, y: 1 });
      await lab.step(14);
      const back = light(full());
      lines.push('  fullscreen hover ' + [part, lit, back].join(' → '));
      if (!(part > 0 && part < 1 && lit === 1 && back === 0)) problems.push(failed.name);
    } finally {
      spy.remove();
      await lab.reduceMotion(true);
    }
    return { lines, problems };
  },
  async pictures(lab) {
    const spy = new FullStateSpy();
    try {
      spy.change(document.documentElement);
      await realWait(10);
      await lab.step(5);
      await lab.mouseTo(middleOf(full()));
      await lab.step(4);
      return [await lab.screenNow('pause-exit')];
    } finally {
      spy.change(null);
      await realWait(10);
      spy.remove();
      await lab.mouseTo({ x: 1, y: 1 });
    }
  },
  canary: caught(failed),
};
export default STATE;
