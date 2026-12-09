// Friends (#676, part 2; the service is server/saves/friends.mjs): a cloud save account's friends on this site, who of
// them is online and in which room, the requests both ways and the invites. Signed in, the game says where it is
// every 8 s (online, its room if it's in one and its host lets friends see it), and the answer is the
// friends as they stand; Play together's Friends tab asks more often while it shows. Signed out, there are none:
// friends are an account's, so they follow it to every device.
import { G } from '../state';
import * as api from '../loot/cloudApi';
import { signedIn } from '../loot/cloud';
import { session, partners } from './session';
import { savedTag } from './nameTag';
import { PROTOCOL } from './protocol';
import { versionProblem, type Build } from './version';

declare const __BUILD__: { ref: string; time: string };

/** this page's build, said with its presence (the lab says another, to play an older page) */
export const BUILD_SAID: Build = { v: PROTOCOL, at: Date.parse(__BUILD__.time) };

/** how often the game says where it is (ms), and so hears of an invite: every half minute, an invite took that long
 *  to show (from Kenneth: a friend doesn't always get it); the service counts a friend online for 75 s after */
const EVERY = 8_000;
/** how often while the Friends tab shows */
const SOON = 5_000;
/** where appearing offline is kept (local storage): the device's choice */
const HIDDEN_KEY = 'last-stand.friends.hidden.v1';

/** the friends as the service last said (null: not asked yet, or signed out) */
let view: api.FriendsView | null = null;
/** the last call's problem, said in the Friends tab ('' when it answered) */
let problem = '';
let timer: ReturnType<typeof setTimeout> | undefined;
let soon = false;
let asking: Promise<void> | null = null;
const listeners = new Set<() => void>();
/** the invites already told of (a toast once each) */
const told = new Set<string>();
let onInvite: (invite: api.FriendInvite) => void = () => {};
/** how long a friend told of as come online isn't told of again (ms): one whose link drops and comes back, or who
 *  comes and goes, is told of once (from Kenneth: no repeats "when someone flickers") */
const ONLINE_AGAIN_MS = 10 * 60_000;
/** the friends offline in the last view, and whose view it was (its friend code): null before the first view of an
 *  account, which tells of none, so the friends already online as one signs in come with no word; a friend just added
 *  wasn't offline in it, so comes with none either */
let wasOffline: { code: string; ids: Set<string> } | null = null;
/** when each friend was last told of as come online (ms) */
const toldOnline = new Map<string, number>();
let onOnline: (friend: api.Friend) => void = () => {};

/** The friends as last read (null signed out or before the first answer). */
export const friendsView = (): api.FriendsView | null => (signedIn() ? view : null);
/** What went wrong with the last call ('' if nothing). */
export const friendsProblem = (): string => problem;
/** Whether this device shows its player offline to friends. */
export function appearOffline(): boolean {
  try { return localStorage.getItem(HIDDEN_KEY) === '1'; } catch { return false; }
}
/** Shows this player offline to friends, or online again; said at once. */
export function setAppearOffline(on: boolean): void {
  try { localStorage.setItem(HIDDEN_KEY, on ? '1' : '0'); } catch { /* kept for this visit alone */ }
  void refreshFriends(true);
}
/** Calls `fn` whenever the friends change. */
export function onFriends(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
/** `fn` hears each new invite once (the lobby's toast). */
export function onFriendInvite(fn: (invite: api.FriendInvite) => void): void { onInvite = fn; }
/** `fn` hears each friend come online (the lobby's toast): seen offline in the view before and online in this one,
 *  none while this player appears offline, none in this game's own room, and none told of in the last ten minutes. */
export function onFriendOnline(fn: (friend: api.Friend) => void): void { onOnline = fn; }

/** The friends told of as come online forgotten (the lab's canary: one who flickers is then told of again). */
export function forgetToldOnline(): void { toldOnline.clear(); }

/** The friends come online since the view before `next` (none for an account's first view). */
function cameOnline(next: api.FriendsView, now: number): api.Friend[] {
  const before = wasOffline?.code === next.code ? wasOffline.ids : null;
  wasOffline = { code: next.code, ids: new Set(next.friends.filter((f) => !f.online).map((f) => f.id)) };
  // (a player who appears offline hears of none: the friend would be told nothing of them either)
  if (!before || appearOffline()) return [];
  return next.friends.filter((f) => {
    if (!f.online || !before.has(f.id) || (f.room && f.room.code === session.code)) return false;
    const last = toldOnline.get(f.id);
    if (last !== undefined && now - last < ONLINE_AGAIN_MS) return false;
    toldOnline.set(f.id, now);
    return true;
  });
}

/** The room this game is in as its friends may see it, or null (none, or its host keeps it from friends). */
export function presenceRoom(): api.Presence['room'] {
  if (session.status !== 'hosting' && session.status !== 'joined') return null;
  if (session.opening) return null;
  return {
    code: session.code, name: session.roomName, map: G.arena.biome,
    wave: G.run && !G.run.duel ? G.run.wave : session.wave,
    players: partners().length + 1, size: session.max, kind: session.kind, friends: session.friends,
  };
}

function presence(): api.Presence {
  return { name: session.tag || savedTag(), cls: G.profile.classId, room: presenceRoom(), hidden: appearOffline(), build: BUILD_SAID };
}

/** The view taken in: listeners told, each new invite heard once. */
function took(next: api.FriendsView): void {
  view = next;
  problem = '';
  for (const invite of next.invites) {
    const key = `${invite.id} ${invite.room.code} ${invite.when}`;
    if (told.has(key)) continue;
    told.add(key);
    onInvite(invite);
  }
  for (const friend of cameOnline(next, Date.now())) onOnline(friend);
  for (const fn of listeners) fn();
}

/** Says where this game is now and takes the answer (`now`: at once, not waiting its turn). */
export function refreshFriends(now = false): Promise<void> {
  if (!signedIn()) {
    view = null;
    wasOffline = null;
    return Promise.resolve();
  }
  if (asking && !now) return asking;
  asking = api.sayPresence(presence()).then(took, (e: unknown) => {
    problem = problemOf(e, 'The friends list could not be reached.');
    for (const fn of listeners) fn();
  }).finally(() => {
    asking = null;
    schedule();
  });
  return asking;
}

function schedule(): void {
  clearTimeout(timer);
  timer = setTimeout(() => void refreshFriends(), soon ? SOON : EVERY);
}

/** Asked more often while the Friends tab shows (`on`), back to `EVERY` otherwise. */
export function watchFriends(on: boolean): void {
  if (soon === on) return;
  soon = on;
  if (on) void refreshFriends(true);
  else schedule();
}

/** Starts saying where the game is, every `EVERY` while signed in, as soon as its room changes, and as its page is
 *  looked at again (a hidden page's timers are held back, by up to a minute). */
export function initFriends(): void {
  let roomSaid = '';
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refreshFriends(true); });
  setInterval(() => {
    const room = JSON.stringify(presenceRoom());
    if (room === roomSaid) return;
    roomSaid = room;
    if (signedIn()) void refreshFriends(true);
  }, 2_000);
  void refreshFriends(true);
}

/** What the player is told of a failed call: the service's own words, or, where its server has no friends yet (a
 *  PR's preview runs against the deployed service, which gets them only as the change merges), that. */
function problemOf(e: unknown, offline: string): string {
  if (e instanceof api.CloudError && e.status === 404) return 'Friends aren\'t on the cloud saves server yet.';
  return e instanceof api.CloudError && e.status ? e.message : offline;
}

/** Runs a change to the friends (a request, an accept, a removal...), takes the view it answers, and resolves to
 *  what went wrong ('' when nothing did). */
export async function changeFriends(change: () => Promise<api.FriendsView>): Promise<string> {
  try {
    took(await change());
    return '';
  } catch (e) {
    return problemOf(e, 'The friends list could not be reached.');
  }
}

/** What's in the way of friend `id` and this page playing together, as last said ('' nothing: none for one offline,
 *  of whom nothing is known). */
export function olderVersion(id: string): string {
  const friend = friendsView()?.friends.find((f) => f.id === id);
  return friend?.online ? versionProblem(BUILD_SAID, friend.build, friend.name) : '';
}

/** `olderVersion`, asked of the service again first where it says something: one who has just reloaded is let be. */
export async function olderVersionNow(id: string): Promise<string> {
  if (!olderVersion(id)) return '';
  await refreshFriends(true);
  return olderVersion(id);
}

/** Invites friend `id` into this game's room; resolves to what went wrong ('' when nothing did). */
export async function invite(id: string): Promise<string> {
  const older = await olderVersionNow(id);
  if (older) return older;
  const room = presenceRoom();
  if (!room) return 'Open or join a room first.';
  if (!room.friends && session.status !== 'hosting') return 'The host keeps this room from friends.';
  try {
    await api.inviteFriend(id, { ...room, friends: true });
    return '';
  } catch (e) {
    return problemOf(e, 'The invite could not be sent.');
  }
}
