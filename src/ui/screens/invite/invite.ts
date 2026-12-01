// A friend's invite to play (net/friends.ts hears it from the saves service; from Kenneth: a notification that slides
// down from the top when someone invites you to their party, who invited you, Accept and Decline with a key or a tap
// for each, fading after a while, on every screen and by touch, and never over the run's HUD). It replaces #700's
// toast, which showed in the village alone with Join and Later.
//
// Accept (Y) joins the friend's room from the village at once (`joinInvited`); a room already in a run then says so
// itself (Game in progress, `screens/inProgress/`, #956). Accepted in a run, the join waits for the run's end, so no
// run's unbanked spoils are thrown away by a press: it's said, and done once the hero is back in the village. Decline
// (N) tells the service, so the invite leaves the Friends tab too; let fade, it waits there. It waits unseen, its time
// stood still, while something is over the screen it mustn't lie on (a dialog, the pause menu, the hall of heroes, a
// loading bar; in a run the wave's banner, the choice after a wave, the down note, the summary); in the village it
// stands under the crest (the village's name, a room's badge), and in a run it stands
// under the HUD's top (the wave's badge, the band of the foe's frame under the aim, the watching bar) between the
// party's frames and the minimap's column.
import { G } from '../../../state';
import * as cloudApi from '../../../loot/cloudApi';
import { changeFriends, onFriendInvite } from '../../../net/friends';
import { signedIn } from '../../../loot/cloud';
import { session } from '../../../net/session';
import { wasPressed } from '../../../core/input';
import { sfx } from '../../../core/audio';
import { coopOpen, joinInvited, roomLine } from '../../coop';
import { dialogOpen } from '../../dialogs';
import { heroSelectOpen } from '../../heroSelect';
import { isJoining } from '../../readying';
import { screen } from '../../screenKit';

/** how long an invite stays shown (ms of being seen), then fades: it waits in the Friends tab after */
export const INVITE_MS = 20_000;
/** how long the word that an accepted invite waits for the run's end stays (ms) */
const AFTER_RUN_MS = 3_500;
/** how long its fade takes before it's hidden (ms: `.leaving`'s transition) */
const FADE_MS = 600;
/** the space it keeps from what's round it and from the window's edges (css px) */
const GAP = 8;
/** what stands above it in a run, its top put under the lowest shown */
const OVER_IT = ['#wavebadge', '#spectate', '#duel-score'];
/** the band the foe's frame under the aim takes in a run, under its top, at the HUD's scale (css px of the reference
 *  layout): kept whether a foe is aimed at or not, so the toast never moves as one is */
const TARGET_BAND = 52;
/** what stands either side of it at its height: its width kept between them */
const BESIDE_IT = ['#party', '#minimap-wrap', '#btn-view', '#btn-scores', '#btn-pause', '#btn-full', '#touch-village'];
/** what stands above it in the village, its top put under the lowest shown: the crest (the village's name, a room's
 *  badge under it) and a co-op watcher's Spectate button under the badge (#956) */
const UNDER_IN_VILLAGE = ['.menu-crest', '#watch-run'];
/** its top with none of those shown (css px) */
const NO_CREST_TOP = 14;
/** the least width it keeps on the screen's middle (css px): narrower, it stands in the middle of the gap instead */
const LEAST_ROOM = 360;
/** what it waits behind in a run (each shown over the screen's middle or top for a while) */
const WAITS_IN_RUN = ['#banner', '#decision', '#down-note', '#duel-result'];

let outer: HTMLElement | null = null;
/** the invite shown (null: none) */
let shown: cloudApi.FriendInvite | null = null;
/** what it says now: the invite, or (accepted in a run) that the join waits */
let saying: 'invite' | 'afterRun' = 'invite';
/** how long it's been seen (ms), its time running only while it is */
let seenFor = 0;
let lastAt = 0;
/** shown and not waiting: slid in */
let isIn = false;
let fadeTimer: ReturnType<typeof setTimeout> | undefined;
/** a room to join once this run is over (an invite accepted in a run) */
let joinAfterRun = '';
/** its place as last written, so it's written only as it changes */
let placed = '';

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The element `selector` names, if it shows. */
function visible(selector: string): HTMLElement | null {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element || element.classList.contains('hidden')) return null;
  return element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? element : null;
}

/** Whether it must wait unseen now. */
function waits(): boolean {
  if (dialogOpen() || coopOpen() || G.menuOpen || heroSelectOpen() || isJoining()) return true;
  // (any modal up: the pause menu, the summary, the guide, How to play, a joiner's Game in progress)
  if ([...document.querySelectorAll<HTMLElement>('.modal:not(.hidden)')].some((m) => m.checkVisibility())) return true;
  return G.mode === 'run' && WAITS_IN_RUN.some((selector) => visible(selector) !== null);
}

/** The HUD's scale (`--hud`, src/ui/scale.ts). */
function hudScale(): number {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud')) || 1;
}

/** Where its top stands in a run (css px): under the lowest of what stands above it, and the aimed foe's band. */
function runTop(): number {
  let top = 0;
  for (const selector of OVER_IT) {
    const element = visible(selector);
    if (element) top = Math.max(top, element.getBoundingClientRect().bottom);
  }
  const target = document.getElementById('target');
  if (target) top = Math.max(top, parseFloat(getComputedStyle(target).top) + TARGET_BAND * hudScale());
  return top + GAP;
}

/** Where its top stands in the village (css px): under the crest, the village's name and a room's badge under it (from
 *  review: over the crest it hid the name while it showed), and under the Spectate button where one stands there. */
function villageTop(): number {
  let top = 0;
  for (const selector of UNDER_IN_VILLAGE) {
    const element = visible(selector);
    if (element) top = Math.max(top, element.getBoundingClientRect().bottom);
  }
  return top > 0 ? top + GAP : NO_CREST_TOP;
}

/** Its place: its top (in a run under the HUD's top, in the village under its crest), and its middle and width between what
 *  stands either side of it at its height. Written only as it changes. */
function place(box: HTMLElement): void {
  const inRun = G.mode === 'run';
  const top = inRun ? runTop() : villageTop();
  const bottom = top + box.offsetHeight;
  let left = GAP;
  let right = innerWidth - GAP;
  for (const selector of BESIDE_IT) {
    const element = visible(selector);
    if (!element) continue;
    const r = element.getBoundingClientRect();
    if (r.width < 1 || r.bottom <= top || r.top >= bottom) continue;
    if (r.left + r.right < innerWidth) left = Math.max(left, r.right + GAP);
    else right = Math.min(right, r.left - GAP);
  }
  // (on the screen's middle, as wide as the nearer side leaves it; off it, between them, only where that's too narrow)
  const half = Math.min(innerWidth / 2 - left, right - innerWidth / 2);
  const middle = half * 2 >= LEAST_ROOM ? innerWidth / 2 : (left + right) / 2;
  const room = half * 2 >= LEAST_ROOM ? half * 2 : right - left;
  const at = `${Math.round(top)} ${Math.round(middle)} ${Math.round(room)}`;
  if (at === placed) return;
  placed = at;
  box.style.top = `${Math.round(top)}px`;
  box.style.left = `${Math.round(middle)}px`;
  box.style.setProperty('--it-room', `${Math.max(0, Math.round(room))}px`);
}

/** What it says, for `invite` (or that its join waits for the run's end). */
function write(box: HTMLElement, invite: cloudApi.FriendInvite): void {
  const who = box.querySelector('.it-who')!;
  const room = box.querySelector('.it-room')!;
  if (saying === 'afterRun') {
    who.innerHTML = `You'll join <b>${esc(invite.name)}</b> once this run is over`;
    room.textContent = 'Bank or finish the run: your spoils are yours to keep.';
  } else {
    who.innerHTML = `<b>${esc(invite.name)}</b> invites you to play`;
    room.textContent = roomLine(invite.room);
  }
  box.querySelector('.it-buttons')!.classList.toggle('hidden', saying === 'afterRun');
  box.style.setProperty('--it-ms', `${saying === 'afterRun' ? AFTER_RUN_MS : INVITE_MS}ms`);
}

/** `invite` shown, in place of any before it (none over Play together, whose Friends tab shows it, or for this
 *  game's own room). */
export function showInvite(invite: cloudApi.FriendInvite): void {
  if (!outer || invite.room.code === session.code || coopOpen()) return;
  clearTimeout(fadeTimer);
  shown = invite;
  saying = 'invite';
  seenFor = 0;
  lastAt = performance.now();
  isIn = false;
  placed = '';
  outer.classList.remove('in', 'leaving', 'held');
  write(outer, invite);
  outer.classList.remove('hidden');
}

/** Whether an invite is shown (slid in, not waiting), and what it says, for the lab. */
export function inviteShown(): { shown: boolean; text: string; afterRun: boolean } {
  const text = (outer?.querySelector('.it-text')?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const seen = !!shown && isIn && !outer?.classList.contains('held');
  return { shown: seen, text, afterRun: saying === 'afterRun' };
}

/** A room waiting for the run's end to be joined ('' none), for the lab. */
export const joinWaiting = (): string => joinAfterRun;

/** The service told the invite is answered (an invite only comes signed in: none to tell signed out). */
function dismiss(invite: cloudApi.FriendInvite): void {
  if (signedIn()) void changeFriends(() => cloudApi.dismissInvite(invite.id));
}

/** Put away at once, a join waiting for the run's end let go too (the lab's states, as they close). */
export function putInviteAway(): void {
  clearTimeout(fadeTimer);
  shown = null;
  isIn = false;
  joinAfterRun = '';
  outer?.classList.add('hidden');
  outer?.classList.remove('in', 'leaving', 'held');
}

/** It fades and goes. */
function leave(): void {
  if (!outer || !shown) return;
  shown = null;
  isIn = false;
  outer.classList.add('leaving');
  const box = outer;
  clearTimeout(fadeTimer);
  fadeTimer = setTimeout(() => { if (!shown) box.classList.add('hidden'); box.classList.remove('in', 'leaving', 'held'); }, FADE_MS);
}

/** Accept: the room joined now, or (in a run) once it's over. */
export function acceptInvite(): void {
  const invite = shown;
  if (!invite || saying !== 'invite' || !outer) return;
  sfx.click();
  dismiss(invite);
  if (G.mode === 'run') {
    joinAfterRun = invite.room.code;
    saying = 'afterRun';
    seenFor = 0;
    write(outer, invite);
    // (its time's bar started again for the shorter word)
    outer.classList.remove('in');
    isIn = false;
    return;
  }
  leave();
  joinInvited(invite.room.code);
}

/** Decline: the service told, so the invite leaves the Friends tab too. */
export function declineInvite(): void {
  const invite = shown;
  if (!invite || saying !== 'invite') return;
  sfx.click();
  dismiss(invite);
  leave();
}

screen({
  init() {
    outer = document.getElementById('invite-toast');
    if (!outer) return;
    onFriendInvite(showInvite);
    const press = (selector: string, act: () => void): void => {
      const button = outer!.querySelector<HTMLButtonElement>(selector)!;
      button.addEventListener('click', (e) => { e.stopPropagation(); act(); button.blur(); });
      // (a press on it is its own, never the game's beneath it)
      button.addEventListener('pointerdown', (e) => e.stopPropagation());
    };
    press('.it-accept', acceptInvite);
    press('.it-decline', declineInvite);
    outer.addEventListener('pointerdown', (e) => e.stopPropagation());
  },
  frame() {
    // (an invite accepted in a run: joined once the hero is back in the village, unless he's there already)
    if (joinAfterRun && G.mode === 'menu' && !isJoining()) {
      const code = joinAfterRun;
      joinAfterRun = '';
      if (session.code !== code) joinInvited(code);
    }
    const now = performance.now();
    const dt = now - lastAt;
    lastAt = now;
    if (!outer || !shown) return;
    // (waiting, it's unseen by its opacity, its time's bar paused with its clock: `.held`)
    const wait = waits();
    outer.classList.toggle('held', wait);
    if (wait) return;
    place(outer);
    // (slid in the frame after it's laid out where it shows, so its slide starts from above its place)
    if (!isIn) { outer.classList.add('in'); isIn = true; return; }
    seenFor += dt;
    if (seenFor >= (saying === 'afterRun' ? AFTER_RUN_MS : INVITE_MS)) { leave(); return; }
    if (saying === 'invite' && wasPressed('y')) acceptInvite();
    else if (saying === 'invite' && wasPressed('n')) declineInvite();
  },
});
