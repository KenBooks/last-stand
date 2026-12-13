// The preview also opens over the village, with its own lighting and floor.
import { G } from '../../../../src/state';
import { chooseColour } from '../../../../src/net/session';
import { uiScales } from '../../../../src/ui/scale';
import { boxOf } from '../lab';
import { closePause, openPause } from '../uiPause';
import { caught, type Steps } from '../uiKit';
import { preview, waitForPicture } from './pauseDye';

const snap = { name: 'instant portrait', what: 'no intermediate opacity on entry' };
const room = () => boxOf(document.querySelector('#pause .pause-box')!).left / uiScales.ui >= 150
  && !document.body.classList.contains('touch');
const green = () => document.querySelector('#pause [data-colour="green"]')!;
const STATE: Steps = {
  order: 37,
  open: () => openPause('settings', false),
  close: closePause,
  async check(canary, lab) {
    if (!room()) return { lines: ['  no room for a desktop preview'], problems: [] };
    const colour = G.player.colour;
    const problems: string[] = [];
    try {
      await lab.reduceMotion(canary);
      await lab.clickOn(green());
      await waitForPicture(lab, 'green');
      await lab.step(6);
      const midway = preview()!.opacity;
      await lab.step(20);
      if (!(midway > 0 && midway < 1)) problems.push(snap.name);
      if (preview()?.opacity !== 1) problems.push('preview did not become opaque');
      await lab.clickOn(document.querySelector('#pause [data-colour="blue"]')!);
      await waitForPicture(lab, 'blue');
      if (preview()?.opacity !== 1) problems.push('fade restarted on recolour');
      return { lines: ['  village preview fade through ' + midway + ' to 1'], problems };
    } finally {
      await lab.reduceMotion(true);
      chooseColour(colour);
    }
  },
  async pictures(lab) {
    if (!room()) return [];
    const colour = G.player.colour;
    try {
      await lab.clickOn(green());
      await waitForPicture(lab, 'green');
      await lab.step(4);
      return [await lab.screenNow('pause-green')];
    } finally {
      chooseColour(colour);
    }
  },
  canary: caught(snap),
};
export default STATE;
