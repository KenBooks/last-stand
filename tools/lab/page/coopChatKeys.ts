// `lab coop --scenarios chat-keys`'s page side (node/coopChatKeys.mjs drives it): Enter as a player's keyboard sends
// it, and a line typed and left a while (from play: "sometimes cannot send messages on enter in chat"). The chat's
// Enter was read from the keys pressed at the next frame, and on a slow game the steps between frames clear those
// (`stepBetweenFrames` in `main.ts`, `endInputFrame`): the box never opened. And the box shut itself for quiet after
// 10 s with a line typed in it, so the next Enter only opened it again.
import { endInputFrame } from '../../../src/core/input';
import type { Lab } from './lab';

/** the line typed */
const TYPED = 'wait for me';

const box = (): HTMLElement | null => document.querySelector<HTMLElement>('#chat');
const field = (): HTMLInputElement | null => document.querySelector<HTMLInputElement>('#chat .chat-input');
const isOpen = (): boolean => !!box()?.classList.contains('open');

/** A key as a keyboard sends it: down and up on the page, where nothing is focused. */
function press(code: string, key: string): void {
  const target = document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
  target.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true, cancelable: true }));
  target.dispatchEvent(new KeyboardEvent('keyup', { code, key, bubbles: true, cancelable: true }));
}

/** The box shut, with nothing typed, as each step begins. */
async function shutBox(lab: Lab): Promise<void> {
  const typed = field();
  if (typed) typed.value = '';
  if (isOpen() && typed) typed.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  (document.activeElement as HTMLElement | null)?.blur?.();
  await lab.step(1);
}

/** Enter pressed between two frames, a step between them clearing the keys as a slow game's does: whether the box
 *  opened. `canary` presses another key, which must read as shut. */
export async function coopChatEnterBetween(lab: Lab, { canary }: { canary: boolean }): Promise<{ open: boolean }> {
  await shutBox(lab);
  if (canary) press('KeyK', 'k');
  else press('Enter', 'Enter');
  endInputFrame();
  await lab.step(1);
  const open = isOpen();
  await shutBox(lab);
  return { open };
}

/** The box opened by Enter and a line typed in it, to be left a while (the node steps both games meanwhile): whether
 *  it opened. `canary` types nothing, so the box shuts for quiet. */
export async function coopChatType(lab: Lab, { canary }: { canary: boolean }): Promise<{ opened: boolean }> {
  await shutBox(lab);
  await lab.step(1, () => ({ keys: ['enter'] }));
  const typed = field();
  if (!typed || !isOpen()) return { opened: false };
  typed.value = canary ? '' : TYPED;
  typed.dispatchEvent(new Event('input', { bubbles: true }));
  return { opened: true };
}

/** The line left typed sent by Enter in the box: whether the box was still open, and whether the line showed as
 *  said. */
export async function coopChatSendTyped(lab: Lab): Promise<{ stillOpen: boolean; said: boolean }> {
  const stillOpen = isOpen();
  if (stillOpen) field()?.form?.requestSubmit();
  await lab.step(1);
  const lines = [...document.querySelectorAll('#chat .chat-line')].map((line) => line.textContent ?? '');
  await shutBox(lab);
  return { stillOpen, said: lines.some((line) => line.includes(TYPED)) };
}
