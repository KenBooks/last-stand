// The cloud save's trouble said where the player is (`#cloud-toast`, drawn by the engine with the other cards at the
// top's middle, ui/toastSheet.ts): signed out by an ended session, a write the service refused, offline, the cloud save
// deleted from another device. Each was said on the save slots screen's bar alone (loot/cloud.ts `setStatus`), so a
// player who never opened it played on believing his changes went up, and found them missing on his other device
// (from play, Kenneth's: "opened on PC at home, then closed. After on same account opened on laptop, none was saved").
// Shown in the lobby (never over a run, nor over the save slots screen, whose bar says it: it waits for them to
// close), once a trouble: put away, the same one isn't said again, and it goes once the cloud syncs again.
import { G } from '../state';
import { sfx } from '../core/audio';
import { cloudStatus } from '../loot/cloud';

/** what it said last (put away or not): the same trouble isn't said twice */
let said = '';
/** a show waiting for the lobby */
let waiting = 0;
/** the save slots screen, where the trouble is set right, and whether it shows now */
let openSlots: () => void = () => {};
let slotsShown: () => boolean = () => false;

const toast = (): HTMLElement => document.getElementById('cloud-toast')!;

/** What troubles the cloud save now, as the save slots screen's bar says it ('' when nothing does). */
export function cloudTrouble(): string {
  const { status, message } = cloudStatus();
  if (status === 'error') return `Cloud save not synced: ${message || 'the server refused it'}.`;
  // (signed out with a reason is the session ended: signed out by the player says nothing)
  if (status === 'signedOut' || status === 'offline' || status === 'unlinked') return message;
  return '';
}

/** Its buttons wired: Save slots opens that screen (`open`), Later puts it away; `shown` tells whether that screen
 *  shows (the card waits while it does). */
export function initCloudToast(open: () => void, shown: () => boolean): void {
  openSlots = open;
  slotsShown = shown;
  const card = toast();
  card.querySelector<HTMLElement>('.ct-open')!.onclick = () => { sfx.click(); card.classList.add('hidden'); openSlots(); };
  card.querySelector<HTMLElement>('.ct-later')!.onclick = () => { sfx.click(); card.classList.add('hidden'); };
}

/** Shown, or put away, as the cloud's status now says (called on each change of it). */
export function sayCloudTrouble(): void {
  const trouble = cloudTrouble();
  const card = toast();
  clearTimeout(waiting);
  if (!trouble) {
    card.classList.add('hidden');
    said = '';
    return;
  }
  if (trouble === said) return;
  said = trouble;
  card.querySelector<HTMLElement>('.ct-text')!.textContent = trouble;
  const show = (): void => {
    if (G.mode === 'menu' && !slotsShown()) card.classList.remove('hidden');
    else waiting = window.setTimeout(show, 2000);
  };
  show();
}

/** Whether it shows now. */
export const cloudToastShown = (): boolean => !toast().classList.contains('hidden');
