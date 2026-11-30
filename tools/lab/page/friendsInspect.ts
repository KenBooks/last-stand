// `lab friends`'s partner inspected in the village (node/friends.mjs drives it; the window ui/screens/inspect): this
// game's hero stands by a partner in the room and presses E as a player does, the window must show the partner's
// gear as his look says it, and its Add friend asks his game to be friends, whose ask is answered from the top of its
// screen (from play: "possible to add as a friend while in a party, currently no way (need to leave the room)", "add
// friend and trade should both be possible from (E)Inspect option"). Every press is the browser's own.
import { G } from '../../../src/state';
import { SLOTS } from '../../../src/data/items';
import { lookOf, partners } from '../../../src/net/session';
import { nameOf } from '../../../src/ui/coop';
import type { Player } from '../../../src/entities/player';
import type { Lab } from './lab';

/** how far from the partner the hero is stood (m: within the window's reach, 2.2) */
const BESIDE = 1.2;
/** the frames for the hero to stand there and the prompt to come, and for a press to be heard */
const STAND_FRAMES = 20;
const PRESS_FRAMES = 2;

/** What the inspect window showed of a partner. */
export interface Inspected {
  open: boolean;
  title: string;
  /** each slot's item name as the window shows it, and as the partner's look says it ('' none) */
  shown: string[];
  worn: string[];
  /** the Add friend and Trade buttons' words, and whether each is on */
  friend: string; friendOn: boolean; tradeOn: boolean;
}

const text = (element: Element | null): string => element?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
/** Whether an element is on the page and shown (a tree without it, main before the window, shows none). */
const shownIn = (selector: string): boolean => {
  const element = document.querySelector(selector);
  return !!element && !element.classList.contains('hidden');
};

/** A slot's item name as the window shows it ('' none). */
const slotName = (b: Element): string => (b.classList.contains('none') ? '' : text(b));

/** The window as it stands now, for partner `name`'s look. */
function readWindow(name: string): Inspected {
  const partner = partners().find((p) => nameOf(p) === name);
  const look = partner ? lookOf(partner) : null;
  const friend = document.querySelector<HTMLButtonElement>('#inspect-friend');
  const trade = document.querySelector<HTMLButtonElement>('#inspect-trade');
  return {
    open: shownIn('#inspect'),
    title: text(document.querySelector('#inspect-title')),
    shown: [...document.querySelectorAll('#inspect-gear .in-slot-name b')].map(slotName),
    worn: SLOTS.map((slot) => look?.eq[slot]?.name ?? ''),
    friend: text(friend), friendOn: !!friend && !friend.disabled, tradeOn: !!trade && !trade.disabled,
  };
}

/** Where the inspect window was last hidden from (a stack), kept as `watchShutting` sees it. */
let shutBy = '';

/** Every hiding of the inspect window kept with its caller, so a window shut unasked says by what. */
function watchShutting(): void {
  const classes = document.querySelector('#inspect')?.classList;
  if (!classes || (classes as { watched?: boolean }).watched) return;
  const add = classes.add.bind(classes);
  classes.add = (...names: string[]) => {
    if (names.includes('hidden')) shutBy = new Error().stack?.split('\n').slice(2, 6).join(' < ') ?? '';
    add(...names);
  };
  (classes as { watched?: boolean }).watched = true;
}

/** What the window's closing reads, as it stands: the mode, a menu, a sit, and how far each partner is. */
function whyShut(): string {
  const hero = G.player;
  const metresTo = (p: Player): string => Math.hypot(p.pos.x - hero.pos.x, p.pos.z - hero.pos.z).toFixed(1);
  const far = partners().map((p) => `${nameOf(p)} ${metresTo(p)} m${p.away ? ' away' : ''}`);
  return `mode ${G.mode}, menu open ${G.menuOpen}, sitting ${Boolean(hero.sitting.pose)}, `
    + `a seat taking E ${Boolean(hero.sitting.takesKey)}, ${far.join(', ') || 'no partners'}; shut by ${shutBy}`;
}

/** E pressed for a frame and let go, as the lab's frames hold a key (`Frame.keys`). */
async function pressE(lab: Lab): Promise<void> {
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(PRESS_FRAMES);
}

/** This game's hero stood beside partner `name` in the village, facing him, and E pressed: what the window shows. */
export async function inspectPartner(lab: Lab, { name }: { name: string }): Promise<Inspected> {
  const partner = partners().find((p) => nameOf(p) === name);
  if (!partner) throw new Error(`lab: friends: no partner ${name} in the room to inspect`);
  watchShutting();
  const hero = G.player;
  hero.pos.set(partner.pos.x + BESIDE, hero.pos.y, partner.pos.z);
  hero.obj.position.x = hero.pos.x;
  hero.obj.position.z = hero.pos.z;
  hero.facing = Math.atan2(partner.pos.x - hero.pos.x, partner.pos.z - hero.pos.z);
  await lab.step(STAND_FRAMES);
  await pressE(lab);
  return readWindow(name);
}

/** The window's Add friend pressed, by the mouse. */
export async function inspectAddFriend(lab: Lab): Promise<void> {
  const button = document.querySelector<HTMLElement>('#inspect-friend');
  if (!button || !shownIn('#inspect')) {
    throw new Error(`lab: friends: no inspect window to press Add friend in (${whyShut()})`);
  }
  await lab.clickOn(button);
}

/** A partner's ask to be friends as the top of the screen shows it ('' none). */
export function inspectAskShown(): string {
  return shownIn('#befriend-ask') ? text(document.querySelector('#befriend-ask-text')) : '';
}

/** The ask answered: Accept (`yes`) or Not now, by the mouse. */
export async function inspectAnswer(lab: Lab, { yes }: { yes: boolean }): Promise<void> {
  const button = document.querySelector<HTMLElement>(yes ? '#befriend-ask-yes' : '#befriend-ask-no');
  if (!button || !inspectAskShown()) throw new Error('lab: friends: no ask to be friends to answer');
  await lab.clickOn(button);
}

/** The window put away (E again, as a player puts it away). */
export async function inspectClose(lab: Lab): Promise<void> {
  if (!shownIn('#inspect')) return;
  await pressE(lab);
}
