// `lab friends`'s side of a page (tools/lab/node/friends.mjs): Play together's Friends tab driven as a player drives
// it, against a saves service and a co-op relay the Node side starts on localhost: a cloud save account made by the
// page's own passkey (a virtual authenticator the Node side gives the browser), a friend's code typed and sent, a
// request accepted from its row, a friend's room joined from the list, a friend invited from the room and the invite
// joined from its toast. Every press is the browser's own click or typing; what the tab shows is read off the page.
import { openCoop, coopOpen } from '../../../src/ui/coop';
import { leaveRoom, session } from '../../../src/net/session';
import { forgetToldOnline, refreshFriends, friendsView } from '../../../src/net/friends';
import { signUpWithPasskey, signedIn } from '../../../src/loot/cloud';
import { input } from '../../../src/core/input';
import { villageMapOpen } from '../../../src/ui/villageMap';
import { helpOpen, menuStowed } from '../../../src/ui/menus';
import { boxOf, middleOf, type Lab } from './lab';
import { textOverOtherText } from './textOnScreen';
import { inspectAskShown } from './friendsInspect';
import { plantInCoop } from './coopPlant';
import { inviteShown } from '../../../src/ui/screens/invite/invite';

/** `element`'s box where the engine draws it, none where there's no element. */
const drawnBox = (element: Element | null | undefined): DOMRect | undefined => (element ? boxOf(element) : undefined);

/** A person's row in the Friends tab (or a room's invite list), as it shows. */
export interface FriendRow {
  /** the section it's under: Invited to a party, Requests, Online, Offline, Sent; a room's picker: Online, In this
   *  room, Offline */
  section: string; name: string; line: string; acts: string[];
  /** whether it stands in the invites' box of its own (`.coop-invites`), apart from the friends' lists */
  boxed: boolean;
  /** the slot each of `acts` stands in, by its column: first, mid or second */
  slots: string[];
}

/** The column a row's button stands in: its slot's class past `coop-act-slot`. */
const slotOf = (button: HTMLElement): string => {
  const slot = button.closest('.coop-act-slot');
  return ['first', 'mid', 'second'].find((name) => slot?.classList.contains(name)) ?? '';
};

/** What a page's Friends tab says, and the session under it. */
export interface FriendsState {
  signedIn: boolean;
  /** the code the tab shows ('' where it shows none) */
  code: string;
  /** the number on the Friends tab's badge (0: none) */
  badge: number;
  rows: FriendRow[];
  /** what the tab said of the last change */
  note: string;
  /** the invite's toast as it shows ('' hidden) */
  toast: string;
  /** what the toast shows: an invite, a friend come online ('' none) */
  toastKind: string;
  /** the friends as the service last said them, by name: online, and their room's code */
  service: { name: string; online: boolean; room: string; busy: boolean }[];
  /** the invites the service last said are waiting, by who sent them */
  invites: string[];
  /** a partner's ask to be friends at the top of the screen ('' none: ui/screens/inspect) */
  befriendAsk: string;
  /** whether Play together is open */
  open: boolean;
  session: string; roomCode: string; partners: number;
  status: string;
}

const text = (element: Element | null): string => element?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
const inDialog = <T extends Element = HTMLElement>(selector: string): T | null =>
  document.querySelector<T>(`#coop ${selector}`);

/** The page's relay and saves service put in its address (`?server=`, `?saves=`), which the game reads at each call;
 *  its name tag kept, and slow-game reports off (their prompt lay over the dialogs on a loaded machine). */
export function friendsUse(_lab: Lab, { server, saves, tag }: { server: string; saves: string; tag: string }): string {
  const address = new URL(location.href);
  address.searchParams.set('server', server);
  address.searchParams.set('saves', saves);
  history.replaceState(history.state, '', `${address.pathname}${address.search}`);
  localStorage.setItem('last-stand.name.v1', tag);
  localStorage.setItem('last-stand-perf-traces', JSON.stringify({ consent: 'off', refusals: 0, sent: [] }));
  return location.search;
}

/** A cloud save account made by this browser's passkey, and the friends read for the first time. */
export async function friendsSignUp(): Promise<string> {
  await signUpWithPasskey();
  await refreshFriends(true);
  return friendsView()?.code ?? '';
}

/** The friends asked for now (as the half minute's call does). */
export async function friendsRefresh(): Promise<void> {
  await refreshFriends(true);
}

/** What the Friends tab and a room's friends to invite show now. */
export function friendsState(): FriendsState {
  const rows: FriendRow[] = [];
  let section = '';
  const heads = '#coop .coop-friends-head, #coop .coop-invites-head';
  for (const element of document.querySelectorAll<HTMLElement>(`${heads}, #coop .coop-friend`)) {
    if (!element.classList.contains('coop-friend')) {
      section = text(element).replace(/\s*·.*$/, '');
      continue;
    }
    const buttons = [...element.querySelectorAll<HTMLElement>('.coop-friend-act')];
    rows.push({
      section, name: text(element.querySelector('.coop-friend-who b')), line: text(element.querySelector('.coop-friend-who small')),
      acts: buttons.map((b) => b.dataset.act ?? ''),
      boxed: element.closest('.coop-invites') !== null,
      slots: buttons.map(slotOf),
    });
  }
  const toast = inviteShown();
  const view = friendsView();
  return {
    signedIn: signedIn(),
    code: text(inDialog('.coop-friend-code')).replace(/-/g, ''),
    badge: Number(text(inDialog('.coop-tab-friends .coop-badge')) || 0),
    rows,
    note: text(inDialog('.coop-friend-note:not(.hidden)')),
    toast: toast.shown ? toast.text : '',
    toastKind: toast.shown ? toast.kind : '',
    service: (view?.friends ?? []).map((f) => ({ name: f.name, online: f.online, room: f.room?.code ?? '', busy: f.busy })),
    invites: (view?.invites ?? []).map((i) => i.name),
    befriendAsk: inspectAskShown(),
    open: coopOpen(),
    session: session.status, roomCode: session.code, partners: session.peers.size,
    status: text(inDialog('.coop-checking')) || text(inDialog('.coop-error')),
  };
}

/** `element` clicked by the mouse; throws naming `what` where there's none. */
async function click(lab: Lab, element: HTMLElement | null, what: string): Promise<void> {
  if (!element) {
    const rows = friendsState().rows.map((r) => `${r.section}/${r.name}[${r.acts.join(',')}]`).join(' ') || 'none';
    throw new Error(`lab: friends: no ${what} (rows ${rows})`);
  }
  await lab.clickOn(element);
}

/** Play together opened on its Friends tab (out of a room; in one, the room's view). */
export async function friendsOpenTab(lab: Lab): Promise<void> {
  if (!coopOpen()) openCoop(true);
  // (the server checked first: its answer writes the dialog afresh, and a click across it was lost on a phone's screen)
  // (it answers in the browser's own time, not the lab's frames: waited for by real timeouts)
  // (said in the rooms' list now, in a line of its own over the pages before: either is waited out)
  const checking = (): boolean => Boolean(inDialog('.coop-checking')) || text(inDialog('.coop-rooms-empty')).startsWith('Checking');
  for (let waited = 0; checking(); waited += 100) {
    if (waited > 15_000) throw new Error('lab: friends: the dialog never found the server');
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  for (let tries = 0; tries < 3; tries++) {
    const tab = inDialog<HTMLElement>('.coop-tab[data-pane="friends"]');
    if (!tab || tab.classList.contains('on')) return;
    await click(lab, tab, 'Friends tab');
  }
  if (!inDialog('.coop-tab[data-pane="friends"].on')) throw new Error('lab: friends: the Friends tab never opened');
}


/** The friend code's field as it stands, and whether the game heard any key typed in it. */
export interface FriendTyping {
  /** what the field holds ('' with no field) */
  value: string;
  /** whether the field has the focus */
  focused: boolean;
  /** the game's keys held or pressed since the frame before (`core/input.ts`): typing must leave them none */
  keysHeard: string[];
  /** what of the village's own the keys opened: the map (M), the bag (I), How to play */
  opened: string[];
}

/** What of the village's own shows now: the map, the bag's panels, How to play. */
function villageShown(): string[] {
  const shown: string[] = [];
  if (villageMapOpen()) shown.push('the map');
  if (!menuStowed()) shown.push('the bag');
  if (helpOpen()) shown.push('How to play');
  return shown;
}

/** what of the village's own showed as the typing began (`friendsTypingFrom`) */
let shownBefore: string[] = [];

/** Play together on its Friends tab and its friend code's field clicked, as a player clicks into it (`select`: what
 *  it holds selected too, so the next typing replaces it), and what of the village's own shows noted. */
export async function friendsClickCode(lab: Lab, { select = false }: { select?: boolean } = {}): Promise<void> {
  await friendsOpenTab(lab);
  const field = inDialog<HTMLInputElement>('#coop-friend-code');
  await click(lab, field, 'friend code field');
  if (select) field!.select();
  else field!.setSelectionRange(field!.value.length, field!.value.length);
  shownBefore = villageShown();
}

/** The friend code's field tapped by a finger and `text` put in it as a phone's keyboard puts it (`lab.type`);
 *  whether the tap focused it (where it didn't, the phone's keyboard would type nowhere: it's clicked into instead). */
export async function friendsTapCode(lab: Lab, { text: typed }: { text: string }): Promise<{ focused: boolean }> {
  await friendsOpenTab(lab);
  const field = inDialog<HTMLInputElement>('#coop-friend-code');
  if (!field) throw new Error('lab: friends: no friend code field to tap');
  await lab.tap(middleOf(field));
  const focused = document.activeElement === field;
  // (a tap that left it unfocused is said by the Node side; the field clicked into instead, so the rest goes on)
  if (!focused) await click(lab, field, 'friend code field');
  await lab.type(typed);
  return { focused };
}

/** frames for what the kit draws to be laid out where it's drawn before a finger taps it (as `clickOn`'s) */
const KIT_LAYOUT_FRAMES = 3;

/** Send request tapped by a finger. */
export async function friendsTapSend(lab: Lab): Promise<void> {
  const button = inDialog<HTMLElement>('.coop-friend-add button');
  if (!button) throw new Error('lab: friends: no Send request to tap');
  // (laid out where the engine draws it first, as `clickOn` waits for it: the dialog written afresh as the code was
  // put in was drawn a frame later, and the finger found nothing there)
  await lab.step(KIT_LAYOUT_FRAMES);
  await lab.tap(middleOf(button));
}

/** A room's open places, and how many of them show an Invite where the engine draws it. */
export function friendsOpenPlaces(): { open: number; invites: number } {
  const places = [...document.querySelectorAll<HTMLElement>('#coop .coop-card.empty')];
  const drawn = places.filter((place) => {
    const invite = place.querySelector('.coop-card-invite');
    return invite !== null && drawnBox(invite)!.width >= 10;
  });
  return { open: places.length, invites: drawn.length };
}

/** The first open place's Invite clicked, once it's laid out where the engine draws it: whether the room's friends
 *  to invite show in the party's place. */
export async function friendsInviteFromPlace(lab: Lab): Promise<{ picking: boolean }> {
  await lab.step(KIT_LAYOUT_FRAMES);
  await click(lab, inDialog('.coop-card.empty .coop-card-invite'), 'Invite on an open place');
  await lab.step(KIT_LAYOUT_FRAMES);
  return { picking: inDialog('.coop-in-room.picking') !== null };
}

/** The friends to invite left by Back to the room: whether the room's cards show again. */
export async function friendsPickerBack(lab: Lab): Promise<{ room: boolean }> {
  await click(lab, inDialog('#btn-coop-picked'), 'Back to the room');
  await lab.step(KIT_LAYOUT_FRAMES);
  return { room: inDialog('.coop-in-room:not(.picking) .coop-list') !== null };
}

/** the canary's open places' Invite taken out, and how to put it back */
let noInvite: (() => void) | null = null;

/** The canary's fault: no Invite on a room's open places (as main had none: from play, "No way to access
 *  friends/invite them when in party right?"); `on` false puts it back. */
export function friendsPlantNoInvite(_lab: Lab, { on }: { on: boolean }): void {
  noInvite?.();
  noInvite = null;
  if (!on) return;
  const undo = plantInCoop([{ at: '.coop-card-mark > .coop-card-invite', box: { display: 'none' } }]);
  if (undo) {
    noInvite = undo;
    return;
  }
  const style = document.createElement('style');
  style.textContent = '#coop .coop-card-invite { display: none !important; }';
  document.head.append(style);
  noInvite = () => style.remove();
}

/** Somewhere else in the tab clicked (the label of the player's own code), the field let go as a click away does. */
export async function friendsClickAside(lab: Lab): Promise<void> {
  await click(lab, inDialog('.coop-friend-me > span'), 'the own code\'s label');
}

/** The friend code's field now, and what the game heard of what was typed in it. */
export function friendsTyping(): FriendTyping {
  const field = inDialog<HTMLInputElement>('#coop-friend-code');
  const opened = villageShown().filter((what) => !shownBefore.includes(what));
  return {
    value: field?.value ?? '', focused: Boolean(field) && document.activeElement === field,
    keysHeard: [...new Set([...input.down, ...input.pressed])], opened,
  };
}

/** the canary's plant: the friend code's field emptied each time the dialog writes it afresh, as it was written */
let typedLost: MutationObserver | null = null;

/** The canary's fault: the friend code's field written empty by every render, what's typed lost (as before the fix). */
export function friendsPlantTypedLost(): void {
  typedLost = new MutationObserver(() => {
    const field = inDialog<HTMLInputElement>('#coop-friend-code');
    if (!field || field.dataset.labSeen) return;
    field.dataset.labSeen = '1';
    field.value = '';
  });
  typedLost.observe(document.getElementById('coop')!, { childList: true, subtree: true });
}

/** The canary's fault taken out again, so the run goes on to send the request. */
export function friendsUnplantTypedLost(): void {
  typedLost?.disconnect();
  typedLost = null;
}

/** The button `act` on `name`'s row pressed (Accept, Join, Invite...). */
export async function friendsAct(lab: Lab, { name, act }: { name: string; act: string }): Promise<void> {
  const rows = [...document.querySelectorAll<HTMLElement>('#coop .coop-friend')];
  const row = rows.find((r) => text(r.querySelector('.coop-friend-who b')) === name);
  await click(lab, row?.querySelector<HTMLElement>(`.coop-friend-act[data-act="${act}"]`) ?? null, `${act} on ${name}'s row`);
}

/** The text drawn over other text in a room's cards, the friends' rows and the invite's banner, as `where` says. */
export function friendsTextOver(_lab: Lab, { where }: { where: string }): string[] {
  return ['#coop .coop-card', '#coop .coop-friend', '#invite-toast:not(.hidden)']
    .flatMap((selector) => textOverOtherText(selector, where));
}

/** The canary's fault: a room's cards laid out as before Victor's review of #700, each card's name and class let run
 *  on past their column over the stats beside them, as a narrow card showed them. */
export function friendsPlantOverlap(): void {
  // (drawn by the engine: the stats laid back over the name's column, as the page's narrow grid ran the name on)
  if (plantInCoop([{ at: '.coop-list > .coop-card .coop-card-stats', box: { margin: [0, 0, 0, -260] } }])) return;
  const style = document.createElement('style');
  // (the name's column held to 12 px, as a narrow card squeezed it, and its text let run on past it)
  style.textContent = '#coop .coop-list > .coop-card { grid-template-columns: 36px 12px auto minmax(48px, auto) !important; } '
    + '#coop .coop-card-who b, #coop .coop-card-who small { overflow: visible !important; }';
  document.head.append(style);
}

/** Where the Friends tab's parts stand (css px): what moves as a note, a count or a button comes would show here. */
export interface FriendsLayout {
  /** the top of the player's own code's line, under the add box and its note */
  meTop: number;
  /** each tab's left edge */
  tabs: number[];
}

/** Where the Friends tab's parts stand now. */
export function friendsLayout(): FriendsLayout {
  const me = drawnBox(inDialog('.coop-friend-me'))?.top ?? -1;
  const tabs = [...document.querySelectorAll<HTMLElement>('#coop .coop-tab')]
    .map((tab) => Math.round(boxOf(tab).left * 10) / 10);
  return { meTop: Math.round(me * 10) / 10, tabs };
}

/** The columns the Friends tab's rows and a room's cards don't share, said as problems: every row's first, middle and
 *  second buttons' slots at one left edge across all the tab's lists and the invites' box, and every card's stats and mark at one edge. */
export function friendsColumns(_lab: Lab, { where }: { where: string }): string[] {
  const edgesOf = (selector: string, side: 'left' | 'right'): number[] =>
    [...document.querySelectorAll<HTMLElement>(selector)]
      .filter((element) => element.getClientRects().length > 0)
      .map((element) => boxOf(element)[side]);
  const apart = (edges: number[]): number => (edges.length ? Math.max(...edges) - Math.min(...edges) : 0);
  const columns: [string, string, 'left' | 'right'][] = [
    ['the friends\' first buttons', '#coop .coop-friends-sections .coop-act-slot.first', 'left'],
    ['the friends\' Invite buttons', '#coop .coop-friends-sections .coop-act-slot.mid', 'left'],
    ['the friends\' second buttons', '#coop .coop-friends-sections .coop-act-slot.second', 'left'],
    ['the cards\' stats', '#coop .coop-card:not(.empty) .coop-card-stats', 'left'],
    ['the cards\' marks', '#coop .coop-card .coop-card-mark', 'right'],
  ];
  return columns.flatMap(([name, selector, side]) => {
    const off = apart(edgesOf(selector, side));
    return off > 1 ? [`${where}: ${name} aren't in one column (${off.toFixed(1)} px apart)`] : [];
  });
}

/** The canary's fault for the columns and the shifts: the rows' button slots sized by what they hold, and the note's
 *  and the badge's room let go while they're empty, as they were before Victor's rule. */
export function friendsPlantShifts(): void {
  const drawn = plantInCoop([
    { at: '.coop-act-slot.first, .coop-act-slot.mid, .coop-act-slot.second', box: { width: 'auto', minWidth: 0 } },
    { at: '.coop-friend-note.blank, .coop-badge.blank', box: { display: 'none' } },
  ]);
  if (drawn) return;
  const style = document.createElement('style');
  style.textContent = '#coop .coop-act-slot { width: auto !important; min-width: 0 !important; } '
    + '#coop .coop-friend-note.blank, #coop .coop-badge.blank { display: none !important; }';
  document.head.append(style);
}

/** Play together put away, as a player walks off into the village. */
export function friendsClose(): void {
  if (coopOpen()) openCoop(false);
}

/** The invite's toast accepted by its key, Y, as a player presses it (the toast hears it at the next frame). */
export async function friendsToastJoin(lab: Lab): Promise<void> {
  if (!inviteShown().shown) throw new Error('lab: friends: no invite shown to accept');
  await lab.press('KeyY');
}

/** The room left by the session's own call, not Leave room's click: a room opened from the toast with the dialog
 *  shut, then opened for its Leave room, shut the dialog at the click and stayed open (what's checked here is the
 *  toast's invite; leaving by the button is `hiddenRoom`'s, and `lab rooms`'). */
export function friendsLeaveRoom(): void {
  leaveRoom();
}

/** A friend come online's toast answered by Invite's key, Y, as a player presses it. */
export async function friendsToastInvite(lab: Lab): Promise<void> {
  const toast = inviteShown();
  if (!toast.shown || toast.kind !== 'online') throw new Error('lab: friends: no friend come online shown to invite');
  await lab.press('KeyY');
}

/** The Friends tab's Appear offline ticked (`on`) or not, as a player clicks it. */
export async function friendsAppearOffline(lab: Lab, { on }: { on: boolean }): Promise<void> {
  const box = inDialog<HTMLInputElement>('#coop-offline');
  if (!box) throw new Error('lab: friends: no Appear offline on the Friends tab');
  if (box.checked !== on) await click(lab, box, 'Appear offline');
  await refreshFriends(true);
}

/** The canary's fault: the friends told of as come online forgotten, so one who flickers is told of again. */
export function friendsForgetOnline(): void {
  forgetToldOnline();
}

/** The create page's "Friends can see and join it" set, as a player ticks it. */
export async function friendsRoomTick(lab: Lab, { on }: { on: boolean }): Promise<void> {
  if (!coopOpen()) openCoop(true);
  const tab = inDialog<HTMLElement>('.coop-tab[data-pane="create"]');
  if (tab && !tab.classList.contains('on')) await click(lab, tab, 'Create room tab');
  const box = inDialog<HTMLInputElement>('#coop-room-friends');
  if (!box) throw new Error('lab: friends: no "Friends can see and join it" on the create page');
  if (box.checked !== on) await click(lab, box, 'the friends tick');
}
