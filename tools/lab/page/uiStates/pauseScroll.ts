// The PR preview adds the developer shortcuts below the regular controls.
// Exercise the real wheel path in the unmodified dialog, including its footer.
import { uiScrollBar } from '../../../../src/engine/ui';
import { drawnFor } from '../../../../src/ui/kit/press';
import { scrollRoom, scrollTo } from '../../../../src/ui/kit/scroll';
import { boxOf, middleOf } from '../lab';
import { pauseTab } from '../../../../src/ui/menus';
import { closePause, openPause } from '../uiPause';
import { caught, type Steps } from '../uiKit';

const missing = { name: 'no pause scrollbar', what: 'the page has overflow and no thumb' };
const pages = () => document.querySelector<HTMLElement>('#pause .pb-pages')!;
const panel = () => drawnFor(pages())!;
const STATE: Steps = {
  order: 402,
  inRun: true,
  open: () => openPause('controls', false),
  close: () => {
    scrollTo(panel(), 0);
    closePause();
  },
  async check(canary, lab) {
    const view = pages(), scroll = panel();
    const extra = document.querySelector<HTMLElement>('#pause .dv-help')!;
    const footer = document.querySelector<HTMLElement>('#pause .pb-build')!;
    const top = boxOf(view).top, bottom = boxOf(footer).top;
    const room = scrollRoom(scroll);
    const problems: string[] = [];
    const lines = ['  Controls including developer help, ' + Math.round(room) + ' px of scroll'];
    if (!extra || !boxOf(extra).height) return { lines, problems: ['Developer help is missing'] };
    if (room <= 1) {
      if (boxOf(extra).bottom > boxOf(view).bottom + 2) problems.push('Developer help clipped');
      return { lines, problems };
    }
    // A hidden What's New list used to take the wheel even on Controls.
    pauseTab('news');
    await lab.step(4);
    const news = drawnFor(document.querySelector('#pause .wn-list')!)!;
    const at = middleOf(view);
    await lab.mouseTo(at);
    await lab.wheel(at, 120);
    await lab.step(18);
    if (scrollRoom(news) > 1 && news.scrolled === 0) problems.push('News did not scroll');
    pauseTab('controls');
    await lab.step(4);
    const look = scroll.looked.bar;
    if (canary) {
      scroll.look({ bar: undefined });
      await lab.step(2);
    }
    if (!uiScrollBar(scroll.id)?.shown) problems.push(missing.name);
    if (canary) scroll.look({ bar: look });
    await lab.wheel(at, innerHeight * 3);
    await lab.step(36);
    lines.push('  wheel reached ' + Math.round(scroll.scrolled) + ' px');
    if (scroll.scrolled < room - 2 || boxOf(extra).bottom > boxOf(view).bottom + 2) {
      problems.push('Wheel could not reveal the last controls');
    }
    if (Math.abs(boxOf(view).top - top) > 1 || Math.abs(boxOf(footer).top - bottom) > 1) {
      problems.push('Pause frame moved with the page');
    }
    return { lines, problems };
  },
  async pictures(lab) {
    return [await lab.screen('pause-shortcuts', ['Scrolled to the last developer shortcut'])];
  },
  canary: caught(missing),
};
export default STATE;
