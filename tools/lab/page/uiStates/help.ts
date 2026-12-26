// `lab ui`'s `help` state (`../uiKit.ts` `Steps`): How to play.
import { showHelp } from '../../../../src/ui/menus';
import type { Pictured } from '../lab';
import { asked, caught } from '../uiKit';
import type { Steps } from '../uiKit';
import { KEYBOARD_CANARY, keyboardWhole, plantKeyboardFitted } from '../uiKeyboard';

const layouts: Pictured[] = [];

/** How to play, opened as the village's notice board opens it (with `--canary`, its keyboard fitted to its rows). */
function openHelp(): void {
  layouts.length = 0;
  showHelp(true);
  if (asked.canary) plantKeyboardFitted();
}

function closeHelp(): void {
  document.getElementById('help')!.classList.add('hidden');
}

const STATE: Steps = {
  order: 40,
  open: openHelp,
  close: closeHelp,
  async check(canary, lab) {
    const found = keyboardWhole();
    if (canary) return found;
    const original = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
    const title = document.querySelector('#help .sm-title')!;
    const centre = () => {
      const box = title.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    };
    await lab.tap(centre());
    if (!document.querySelector('#help .thumb-guide')) found.problems.push('notice board kept keyboard');
    function checkButtons() {
      const box = document.querySelector('#help .modal-box')!.getBoundingClientRect();
      const row = document.querySelector('#help .help-actions')!.getBoundingClientRect();
      if (row.bottom > box.bottom + 1 || row.right > box.right + 1) {
        found.problems.push(`${innerWidth}x${innerHeight}: notice board actions clipped`);
      }
    }
    checkButtons();
    layouts.push(await lab.screen('helpTouch'));
    for (const [width, height] of [[844, 390], [820, 1180]]) {
      await lab.showOn({ width, height, ratio: 1 });
      checkButtons();
      layouts.push(await lab.screen(height === 390 ? 'helpPhone' : 'helpPortrait'));
    }
    await lab.showOn(original);
    await lab.click(centre());
    if (!document.querySelector('#help .kb')) found.problems.push('notice board lost keyboard');
    return found;
  },
  async pictures() { return layouts; },
  canary: caught(KEYBOARD_CANARY),
};
export default STATE;
