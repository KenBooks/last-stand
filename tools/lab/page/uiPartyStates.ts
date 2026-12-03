// `lab ui`'s `partyStates` and `partyStatesTouch`: the run's party frames (`src/ui/partyPanel.ts`) in every status a
// frame says (`updateCoopHud` in `src/ui/coop.ts`): Watching, Banked, Left training, Fallen, In the lobby, Readying,
// Being revived, Down. From play: the host's own frame said "Watching" in a line under its bar, drawn wide, running
// past the frame's foot and cut off. Each status must stand inside its frame, on one line, over neither the name nor
// the bar, and no frame may grow for it: every frame as tall as a plain one of its kind (its border, its portrait),
// all of one width and lined up at one left edge. Its canary lays the status out as it was (`PARTY_LOOK.stateUnder`),
// which must be found.
import { G } from '../../../src/state';
import { portraitUrl } from '../../../src/ui/portraitArt';
import type { Found } from './uiKit';
import type { Clip, Lab, Pictured } from './lab';
import { realWait } from './lab';
import { touchMode } from './uiTouch';

/** A box on the screen (css px). */
type Box = { x: number; y: number; w: number; h: number };
/** A frame as the engine draws it (`partyCardsDrawn`); the parts an older commit doesn't say are left out. */
interface CardDrawn {
  card: Box | null;
  name: Box | null;
  bar?: Box | null;
  state?: Box | null;
  nameShown?: Box | null;
}
/** The party's frames as the commit draws them, and its canary's hold where it has one. */
interface PartyPanel {
  partyCardsDrawn(): CardDrawn[];
  PARTY_LOOK?: { stateUnder: boolean };
}
const PARTY = Object.values(import.meta.glob<PartyPanel>('../../../src/ui/partyPanel.ts', { eager: true }))[0];

/** A frame planted: its words, whether it's the player's own (the host's), its portrait, whether it's down. */
interface Planted {
  name: string;
  cls: string;
  state: string;
  self?: boolean;
  portrait: boolean;
  down?: boolean;
}

/** A plain frame (no status) planted. */
function plain(name: string, cls: string, portrait: boolean, self = false): Planted {
  return { name, cls, state: '', portrait, self };
}

/** The frames planted, a party of four at a time at most (a room's most). The plain ones first, the measure of the
 *  rest (one of each kind: the player's own has its left border alone); then the host's own, as on Kenneth's screen
 *  (his frame, portrait and star, said Watching), and every status with a portrait and without. */
const ROUNDS: Planted[][] = [
  [plain('Ken Room', 'Mage', true, true), plain('Partner', 'Warrior', false), plain('Second', 'Ranger', true)],
  [plain('Ken Room', 'Mage', false, true)],
  [
    { name: 'Ken Room', cls: 'Mage', state: 'Watching', self: true, portrait: true },
    { name: 'Partner', cls: 'Warrior', state: 'Banked', portrait: false },
    { name: 'Second', cls: 'Ranger', state: 'Fallen', portrait: true },
    { name: 'Third', cls: 'Warrior', state: 'In the lobby', portrait: false },
  ],
  [
    { name: 'Ken Room', cls: 'Mage', state: 'Left training', self: true, portrait: false },
    { name: 'Partner', cls: 'Warrior', state: 'Readying 40%', portrait: true },
    { name: 'Second', cls: 'Ranger', state: 'Being revived…', portrait: false, down: true },
    { name: 'A long name too', cls: 'Warrior', state: 'Down · 12s', portrait: true, down: true },
  ],
];
/** the round left showing while the state is pictured: Kenneth's */
const SHOWN = ROUNDS[2];
/** frames for the page's frames to reach the drawn ones */
const FOLLOW_FRAMES = 4;
/** real time a portrait is waited for to load (ms a try, tries) */
const LOAD_WAIT_MS = 20;
const LOAD_TRIES = 50;
/** the room round the frames in a picture (css px) */
const PICTURE_PAD = 12;
/** the most a status's height may be of the name's: a line, never two */
const ONE_LINE = 1.3;
/** each class's portrait a frame with one shows */
const PORTRAITS: Record<string, string> = { Mage: 'mage-11', Warrior: 'warrior-11', Ranger: 'ranger-11' };
/** the problem the canary must raise */
export const PARTY_STATES_CANARY = { name: 'taller than', what: 'the status laid out under the bar, as it was' };

const party = (): HTMLElement => document.querySelector<HTMLElement>('#party')!;

/** A frame's classes as `updateCoopHud` sets them. */
function classesOf(planted: Planted): string {
  const classes = ['pf', 'lab-party'];
  if (planted.self) classes.push('self');
  if (planted.down) classes.push('down');
  else if (planted.state) classes.push('out');
  return classes.join(' ');
}

/** A frame's portrait as `syncPortrait` writes it (none: hidden). */
function portraitOf(planted: Planted): string {
  const url = planted.portrait ? portraitUrl(PORTRAITS[planted.cls]) : undefined;
  const host = planted.self ? ' host' : '';
  if (!url) return `<span class="pf-portrait${host}" hidden></span>`;
  const picture = `<img class="party-portrait" src="${url}" width="36" height="36" alt="">`;
  return `<span class="pf-portrait${host}">${picture}</span>`;
}

/** A frame as `tagFor` writes it, its status and life as `updateCoopHud` does. */
function frameOf(planted: Planted): HTMLElement {
  const frame = document.createElement('div');
  frame.className = classesOf(planted);
  frame.style.setProperty('--class-colour', G.player.cls.accent);
  const life = planted.down ? 20 : 70;
  const heading = `<div class="pf-heading"><span class="pf-name">${planted.name}</span>`
    + `<span class="pf-class">${planted.cls}</span></div>`;
  const bar = `<div class="pf-bar"><div class="pf-fill" style="width:${life}%"></div><div class="pf-mend"></div></div>`;
  const content = `<div class="pf-content">${heading}${bar}<div class="pf-state">${planted.state}</div></div>`;
  frame.innerHTML = `${portraitOf(planted)}${content}<div class="pf-plus">+</div>`;
  return frame;
}

/** A round's frames planted in place of any others, their portraits loaded and drawn. */
async function plant(lab: Lab, round: Planted[]): Promise<void> {
  for (const frame of party().querySelectorAll('.lab-party')) frame.remove();
  for (const planted of round) party().appendChild(frameOf(planted));
  const images = [...party().querySelectorAll('img')];
  for (let tries = 0; tries < LOAD_TRIES && images.some((image) => !image.complete); tries++) {
    await realWait(LOAD_WAIT_MS);
  }
  await lab.step(FOLLOW_FRAMES);
}

/** The status laid out as it was (the canary) or as the commit lays it. */
function layOutOld(old: boolean): void {
  if (PARTY?.PARTY_LOOK) PARTY.PARTY_LOOK.stateUnder = old;
}

/** The frames planted, as Kenneth's party showed them, in touch mode where asked. */
export async function openPartyStates(lab: Lab, touch: boolean): Promise<void> {
  if (touch) await touchMode(lab);
  await plant(lab, SHOWN);
}

/** The planted frames taken away, the status laid out as the commit lays it. */
export function closePartyStates(): void {
  for (const frame of party().querySelectorAll('.lab-party')) frame.remove();
  layOutOld(false);
}

/** Whether `inner` lies within `outer`, to a pixel. */
function inside(inner: Box, outer: Box): boolean {
  return inner.x >= outer.x - 1 && inner.y >= outer.y - 1
    && inner.x + inner.w <= outer.x + outer.w + 1 && inner.y + inner.h <= outer.y + outer.h + 1;
}

/** Whether two boxes share no more than a pixel's edge. */
function apart(one: Box, other: Box): boolean {
  return one.x + one.w <= other.x + 1 || other.x + other.w <= one.x + 1
    || one.y + one.h <= other.y + 1 || other.y + other.h <= one.y + 1;
}

/** A box as a report's words: where, and how large. */
function said(box: Box): string {
  return `${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.w)}x${Math.round(box.h)}`;
}

/** A frame's kind, which a plain frame of measures: its border (the player's own) and its portrait. */
const kindOf = (planted: Planted): string => `${!!planted.self} ${planted.portrait}`;

/** A frame with a status checked against its plain kind's height, the window and the first frame's column. */
function frameChecked(name: string, card: Box, first: Box, plainHeight: number | undefined): string[] {
  const problems: string[] = [];
  if (!inside(card, { x: 0, y: 0, w: innerWidth, h: innerHeight })) {
    problems.push(`partyStates ${name}: the frame reaches past the window`);
  }
  if (Math.abs(card.x - first.x) > 1 || Math.abs(card.w - first.w) > 1) {
    problems.push(`partyStates ${name}: the frame isn't lined up with the first (x ${Math.round(card.x)}, `
      + `${Math.round(card.w)} wide)`);
  }
  if (plainHeight === undefined) problems.push(`partyStates ${name}: no plain frame of its kind to measure it by`);
  else if (card.h > plainHeight + 1) {
    problems.push(`partyStates ${name}: the frame is taller than a plain one (${Math.round(card.h)} px against `
      + `${Math.round(plainHeight)})`);
  }
  return problems;
}

/** A status checked: drawn, inside its frame, on one line, over neither the name as it shows nor the bar. */
function statusChecked(name: string, drawn: CardDrawn, card: Box): string[] {
  const state = drawn.state;
  if (!state) return [`partyStates ${name}: the status isn't drawn`];
  const problems: string[] = [];
  if (!inside(state, card)) problems.push(`partyStates ${name}: the status runs past its frame`);
  if (drawn.name && state.h > drawn.name.h * ONE_LINE) {
    problems.push(`partyStates ${name}: the status takes more than a line`);
  }
  const parts: [string, Box | null | undefined][] = [['name', drawn.nameShown ?? drawn.name], ['bar', drawn.bar]];
  for (const [part, box] of parts) {
    if (box && !apart(state, box)) problems.push(`partyStates ${name}: the status lies over the ${part}`);
  }
  return problems;
}

/** One round's frames read and checked into `found`; its plain frames' heights kept in `plains`. */
function roundChecked(round: Planted[], plains: Map<string, number>, found: Found): void {
  const drawn = PARTY!.partyCardsDrawn();
  if (drawn.length !== round.length) {
    found.problems.push(`partyStates: ${drawn.length} frames drawn, not ${round.length}`);
  }
  const first = drawn[0]?.card;
  round.forEach((planted, at) => {
    const card = drawn[at]?.card;
    if (!card || !first) {
      found.problems.push(`partyStates: ${planted.name}'s frame isn't drawn`);
      return;
    }
    const name = `${planted.name} (${planted.state || 'plain'}${planted.portrait ? ', portrait' : ''})`;
    const state = drawn[at].state;
    found.lines.push(`  ${name}: frame ${said(card)}${state ? `, status ${said(state)}` : ''}`);
    if (!planted.state) {
      if (!plains.has(kindOf(planted))) plains.set(kindOf(planted), card.h);
      return;
    }
    found.problems.push(...frameChecked(name, card, first, plains.get(kindOf(planted))));
    found.problems.push(...statusChecked(name, drawn[at], card));
  });
}

/** Every round's frames checked; with the canary, the status laid out as it was. */
async function check(canary: boolean, lab: Lab): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  if (!PARTY) return { lines: [], problems: ['partyStates: no party panel to read'] };
  if (canary && !PARTY.PARTY_LOOK) found.problems.push('partyStates: no canary hold (PARTY_LOOK) to plant');
  const plains = new Map<string, number>();
  for (const round of ROUNDS) {
    await plant(lab, round);
    layOutOld(canary);
    await lab.step(FOLLOW_FRAMES);
    roundChecked(round, plains, found);
  }
  layOutOld(false);
  await plant(lab, SHOWN);
  return found;
}

/** The screen clipped round the frames drawn, with a little room. */
function clipRound(boxes: Box[]): Clip | undefined {
  if (!boxes.length) return undefined;
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.w));
  const bottom = Math.max(...boxes.map((box) => box.y + box.h));
  return {
    x: Math.max(0, left - PICTURE_PAD),
    y: Math.max(0, top - PICTURE_PAD),
    width: Math.min(innerWidth, right - left + PICTURE_PAD * 2),
    height: Math.min(innerHeight, bottom - top + PICTURE_PAD * 2),
  };
}

/** A picture of each round's frames, clipped round them, named apart in touch mode. */
async function pictures(lab: Lab): Promise<Pictured[]> {
  const shots: Pictured[] = [];
  const touch = document.body.classList.contains('touch') ? '-touch' : '';
  for (const [at, round] of ROUNDS.entries()) {
    await plant(lab, round);
    const boxes = (PARTY?.partyCardsDrawn() ?? []).flatMap((drawn) => (drawn.card ? [drawn.card] : []));
    const words = round.map((planted) => planted.state || 'plain').join(', ');
    shots.push(await lab.screen(`party-states${touch}-${at}`, [words], clipRound(boxes)));
  }
  await plant(lab, SHOWN);
  return shots;
}

/** The two states' check and pictures. */
export const PARTY_STATES = { check, pictures };
