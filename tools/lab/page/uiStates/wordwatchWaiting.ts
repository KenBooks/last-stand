// A host alone at the table sees both waiting lines in Room, next to Return to board.
import { role, type Role } from '../../../../src/net/role';
import { goOut } from '../decorStand';
import { SCREENS } from '../decorMenuText';
import { boxOf, middleOf } from '../lab';
import { caught, type Steps } from '../uiKit';
import { approach, part, sitDown } from './wordwatch';

let previous: Role;
const state: Steps = {
  order: 228,
  async open(lab) {
    previous = role.current;
    await approach(lab);
    role.current = 'host';
    sitDown();
    await lab.step(156);
    await lab.click(middleOf(part('look')));
    await lab.step(100);
  },
  async check(canary, lab) {
    const problems: string[] = [], lines: string[] = [];
    const was = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
    const sizes = [...SCREENS.map(s => s.screen), { width: 628, height: 545, ratio: 1 },
      { width: 420, height: 560, ratio: 1 }, { width: 832, height: 384, ratio: 2.8125 }];
    if (!sizes.some(s => s.width === was.width && s.height === was.height && s.ratio === was.ratio)) sizes.unshift(was);
    if (part('turn').textContent !== 'Co-operative watch' || part('hint').textContent !== 'Waiting for players')
      throw Error('Expected the host waiting for a co-operative game');
    if (canary) part('turn').textContent = 'Co-operative watch '.repeat(8);
    try {
      for (const size of sizes) {
        await lab.showOn(size);
        await lab.step(6);
        const frame = boxOf(part('console')), title = boxOf(part('turn'));
        const hint = boxOf(part('hint')), resume = boxOf(part('resume'));
        const name = size.width + 'x' + size.height;
        if (!resume.width || !title.width || !hint.width || title.top < frame.top || hint.bottom > frame.bottom ||
            title.bottom > hint.top + 1 || Math.max(title.right, hint.right) > resume.left ||
            resume.right > frame.right || resume.top < frame.top || resume.bottom > frame.bottom)
          problems.push('Waiting banner overflow ' + name);
        lines.push(name + ' title and hint ' + Math.round(hint.bottom - title.top) + ' / ' + Math.round(frame.height));
      }
    } finally {
      await lab.showOn(was);
    }
    await lab.step(4);
    await lab.click(middleOf(part('resume')));
    await lab.step(4);
    if (!part('resume').classList.contains('hidden')) problems.push('Return to board did not close Room');
    return { lines, problems };
  },
  canary: caught({ name: 'Waiting banner overflow', what: 'an oversized waiting title' }),
  async close(lab) {
    part('leave').click();
    role.current = previous;
    await goOut(lab);
  },
};
export default state;
