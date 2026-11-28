// `lab ui`'s `help` state (`../uiKit.ts` `Steps`): How to play.
import { showHelp } from '../../../../src/ui/menus';
import { asked, caught } from '../uiKit';
import type { Found, Steps } from '../uiKit';
import { HELP_TEXT_CANARY, plantRulesSqueezed, rulesWhole } from '../uiHelpText';
import { KEYBOARD_CANARY, keyboardWhole, plantKeyboardFitted } from '../uiKeyboard';

/** How to play, opened as the village's notice board opens it (with `--canary`, its keyboard fitted to its rows and
 * its rules squeezed beside it). */
function openHelp(): void {
  showHelp(true);
  if (!asked.canary) return;
  plantKeyboardFitted();
  plantRulesSqueezed();
}

function closeHelp(): void {
  document.getElementById('help')!.classList.add('hidden');
}

/** Its keyboard's lit keys whole, and its rules a column to read, whole in the box. */
function helpWhole(): Found {
  const keyboard = keyboardWhole();
  const rules = rulesWhole();
  return {
    lines: [...keyboard.lines, ...rules.lines],
    problems: [...keyboard.problems, ...rules.problems],
  };
}

const STATE: Steps = {
  order: 40,
  open: openHelp,
  close: closeHelp,
  check: helpWhole,
  canary: caught(KEYBOARD_CANARY, HELP_TEXT_CANARY),
};
export default STATE;
