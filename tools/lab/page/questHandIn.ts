// tools/lab `quest`: the hunt's end as Kenneth's play asked for it (issue #929): the card shown inside a house as out
// of doors; nothing "complete" once the tenth page is taken, the card sending the hero back to Hollis instead; the
// hand-in, Hollis holding the circlet out by its band in his right hand as he gives it; the artifact's card saying
// what it does and where it stands, and only then the hunt done; the circlet lying on its cushion on its stand; and
// the card never in a run, a battleground's or the training grounds' ("Quest should not be visible if not complete in
// battle"), back as the hero comes home.
// Each measure carries a canary of its own (`--canary`), its fault planted where the measure reads it.
import * as THREE from 'three';
import type { Lab, Pictured } from './lab';
import type { HollisQuestApi } from '../../../src/game/hollisQuest';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { enterRoom } from '../../../src/game/rooms';
import { talkAnswerable, talkOpen } from '../../../src/ui/screens/talk/talk';
import { stand, useByE, viewAs } from './houses';
import { toVillage } from './village';
import { cameraYaw, lookBy } from '../../../src/core/renderer';
import { CAMERA } from '../../../src/data/balance';
import { groundHeight } from '../../../src/world/ground';
import { restLine, restOf, restProblems, surfacesOf } from './questRests';

/** What a step of the end found: lines to report, problems, and moments pictured. */
export interface Found { lines: string[]; problems: string[]; moments: Pictured[] }

/** the most frames a talk's lines may take to show, and Hollis's arm to go out with the circlet */
const REVEAL_MOST = 600;
const OFFER_MOST = 180;
/** how the circlet must lie on Hollis's palm: its lowest point at most `touch` over his hand under it and nothing of
 *  it more than `sunk` into it (m: his hand's skin is met as three poses it, a few mm from as drawn), its band's axis
 *  within `level` of up and its front within `facing` of the way to the hero (rad) */
const ON_PALM = { touch: 0.015, sunk: 0.008, level: 0.45, facing: 0.7 };
/** the canary's circlet: turned half round and lifted this far off his palm (m) */
const CANARY_LIFT = 0.04;
/** how far a circlet on its cushion may sink into the plush (m) */
const PLUSH_MOST = 0.006;
/** how far over his table and book the circlet in Hollis's hand stays at least (m) */
const CLEAR_OF_TABLE = 0.02;

const found = (): Found => ({ lines: [], problems: [], moments: [] });
const quest = (): HTMLElement => document.querySelector<HTMLElement>('#quest')!;
const textOf = (selector: string): string => document.querySelector(selector)?.textContent ?? '';

/** Whether `element` is drawn on the page: it and all it's in shown, with a box. */
function drawn(element: Element | null): boolean {
  for (let e = element; e; e = e.parentElement) {
    if (getComputedStyle(e).display === 'none' || e.classList.contains('hidden')) return false;
  }
  return !!element && element.getBoundingClientRect().width > 0;
}

/** The hunt's card inside a house (the hero in one, the hunt under way): drawn as out of doors. Its canary hides the
 *  minimap's column there, as main hid it. */
export async function cardIndoors(lab: Lab, canary: boolean): Promise<Found> {
  const out = found();
  await lab.step(5);
  const wrap = document.querySelector<HTMLElement>('#minimap-wrap')!;
  if (canary) wrap.style.display = 'none';
  const shown = drawn(quest());
  out.lines.push(`card in the ${G.arena.room ?? 'village'}: ${shown ? 'shown' : 'HIDDEN'} ("${textOf('#quest .q-count')}")`);
  if (!G.arena.room) out.problems.push('quest: the card indoors read outside a house');
  if (!shown) out.problems.push(`quest: the card hidden inside a house${canary ? ' (canary)' : ''}`);
  if (canary && shown) out.problems.push('quest: the card hidden indoors went unseen (canary missed)');
  if (canary) wrap.style.display = '';
  out.moments.push(await lab.screen('quest-card-indoors', [`inside the ${G.arena.room}: the hunt's card under the room`]));
  return out;
}

/** Whether the card shows in the run under way, a canary forcing it on there: the line, and its problems. */
function cardInRun(where: string, canary: boolean): { line: string; problems: string[] } {
  if (canary) quest().classList.remove('hidden');
  const shown = drawn(quest());
  const problems: string[] = [];
  if (shown) problems.push(`quest: the card shown in ${where}${canary ? ' (canary)' : ''}`);
  else if (canary) problems.push(`quest: the card forced on in ${where} went unseen (canary missed)`);
  if (canary) quest().classList.add('hidden');
  return { line: `card in ${where}: ${shown ? 'SHOWN' : 'hidden'}`, problems };
}

/** The hunt under way, the card in a battleground's run and in the training grounds' (entered by the ghost by the
 *  yard's gate, as a player enters them): hidden in both, and shown again back in the village. Its canary forces the
 *  card on in each run. Pictured: the run's HUD without it. */
export async function cardOutOfRuns(lab: Lab, canary: boolean): Promise<Found> {
  const out = found();
  const take = (seen: { line: string; problems: string[] }): void => {
    out.lines.push(seen.line);
    out.problems.push(...seen.problems);
  };
  // (a battleground's run, as the lab starts one from the village)
  await lab.setup({ view: 'top' });
  await lab.step(10);
  if (G.mode !== 'run' || G.run?.training) out.problems.push('quest: the battleground’s run never started');
  take(cardInRun(`a run in the ${G.arena.biome}`, canary));
  out.moments.push(await lab.screen('quest-card-in-a-run', ['a run’s HUD: objectives and spoils, no quest card']));
  await toVillage(lab);
  // (the training grounds, by the ghost's card)
  const ghost = villageObject('ghost');
  if (!ghost) {
    out.problems.push('quest: the village has no ghost to enter the training grounds by');
    return out;
  }
  const [x, z] = ghost.stand;
  G.player.walkTo = null;
  G.player.place(new THREE.Vector3(x, groundHeight(x, z), z), 0);
  await lab.step(15);
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(15);
  document.getElementById('btn-start')?.click();
  await lab.until(() => G.mode === 'run' && Boolean(G.run?.training), 600, 'the training grounds never started');
  await lab.step(10);
  take(cardInRun('the training grounds', canary));
  await toVillage(lab);
  await lab.step(5);
  const back = drawn(quest());
  out.lines.push(`card back in the village: ${back ? 'shown' : 'HIDDEN'}`);
  if (!back) out.problems.push('quest: the card gone in the village after a run');
  return out;
}

/** Every page taken: the hunt not done, the card counting ten and sending him back to Hollis, no "complete" said
 *  anywhere. Its canary writes "Quest complete." on the card, as main did then. */
export async function notCompleteYet(lab: Lab, hq: HollisQuestApi, canary: boolean): Promise<Found> {
  const out = found();
  await lab.step(5);
  if (canary) quest().querySelector('.q-done')!.textContent = 'Quest complete.';
  const card = quest().textContent ?? '';
  const artifact = drawn(document.querySelector('#artifact'));
  out.lines.push(`all found: done ${hq.questDone()}, found ${hq.questFound()}, card "${textOf('#quest .q-count')}"`
    + ` / "${textOf('#quest .q-next')}"`);
  if (hq.questDone()) out.problems.push('quest: done as the tenth page was taken, before the hand-in');
  if (!hq.questFound()) out.problems.push('quest: every page taken but the hunt doesn’t wait on Hollis');
  if (!drawn(quest())) out.problems.push('quest: the card gone as the tenth page was taken');
  if (!textOf('#quest .q-count').includes('10 of 10')) out.problems.push('quest: the card doesn’t count 10 of 10');
  if (!textOf('#quest .q-next').includes('Hollis')) out.problems.push('quest: the card doesn’t send him back to Hollis');
  if (/complete/i.test(card) || artifact) {
    out.problems.push(`quest: "complete" said before the hand-in${canary ? ' (canary)' : ''}`);
  } else if (canary) out.problems.push('quest: "complete" before the hand-in went unseen (canary missed)');
  if (canary) quest().querySelector('.q-done')!.textContent = '';
  out.moments.push(await lab.screen('quest-all-found', ['all ten found: back to Hollis, nothing complete yet']));
  return out;
}

async function revealed(lab: Lab): Promise<boolean> {
  for (let i = 0; i < REVEAL_MOST && !talkAnswerable(); i++) await lab.step(1);
  return talkAnswerable();
}

/** the replies offered now and the index of the first whose words include `words` (-1: none) */
function replyWith(words: string): { index: number; button: HTMLButtonElement | null } {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('#talk .tk-reply')];
  const index = buttons.findIndex((b) => (b.querySelector('.tx')?.textContent ?? '').includes(words));
  return { index, button: buttons[index] ?? null };
}

/** The close views' camera turned about the upright to look along `facing` (rad, as the hero's) and tipped down by
 *  `down` more (rad: Hollis sat at his table is under the talk's card from a level eye). */
function turnViewTo(facing: number, down: number): void {
  const yaw = facing - Math.PI;
  const turn = Math.atan2(Math.sin(yaw - cameraYaw()), Math.cos(yaw - cameraYaw()));
  lookBy(-turn / CAMERA.lookSpeed, down / CAMERA.lookSpeed);
}
/** how far the eyes tip down to Hollis's hands for the picture through them (rad: as far as Kenneth's own picture had them, his head near the top of the screen) */
const EYES_DOWN = 0.62;

/** What's wrong with how the circlet lies on Hollis's hands (none when it lies on his palms, level, its front toward
 *  the hero at `hero`), its readings into `lines`. */
function onHisPalm(gift: THREE.Object3D, folk: THREE.Object3D, hero: THREE.Vector3, lines: string[]): string[] {
  const hand: THREE.Mesh[] = [];
  for (const name of ['scholar handR', 'scholar handL']) {
    folk.getObjectByName(name)!.traverse((o) => { if ((o as THREE.Mesh).isMesh) hand.push(o as THREE.Mesh); });
  }
  const rest = restOf(gift, hand, () => true);
  gift.updateWorldMatrix(true, false);
  const axis = new THREE.Vector3(0, 1, 0).transformDirection(gift.matrixWorld);
  const front = new THREE.Vector3(0, 0, 1).transformDirection(gift.matrixWorld).setY(0).normalize();
  const middle = gift.getWorldPosition(new THREE.Vector3());
  const toHero = hero.clone().sub(middle).setY(0).normalize();
  const tilt = axis.angleTo(new THREE.Vector3(0, 1, 0)), turned = front.angleTo(toHero);
  const deg = (rad: number): string => `${(rad * 180 / Math.PI).toFixed(0)}°`;
  lines.push(`  on his palm: ${rest.lowest === Infinity ? 'nothing of his hand under it' : restLine(rest)}`
    + `; its band ${deg(tilt)} off level, its front ${deg(turned)} off the way to the hero`);
  const wrong: string[] = [];
  if (rest.lowest === Infinity || rest.lowest > ON_PALM.touch) wrong.push('quest: the circlet isn’t on Hollis’s palm');
  if (rest.sunk > ON_PALM.sunk) wrong.push(`quest: the circlet is sunk ${(rest.sunk * 1000).toFixed(0)} mm into his hand`);
  if (tilt > ON_PALM.level) wrong.push(`quest: the circlet on his palm leans ${deg(tilt)} off level`);
  if (turned > ON_PALM.facing) wrong.push(`quest: the circlet’s front is turned ${deg(turned)} from the hero`);
  return wrong;
}

/** The hand-in at Hollis's table: the marked reply, his hand out with the circlet hanging from it, taken, the artifact's
 *  card (what it does, where it stands, the quest complete), and only then the hunt done. The circlet lies on his
 *  palm, its front toward the hero (from play, hung from his fingers: "can't even see it properly", "He should hold it
 *  in his palm, and make sure the front is visible"). Its canary turns the circlet half round and lifts it off his
 *  hand. */
export async function handIn(lab: Lab, hq: HollisQuestApi, canary: boolean): Promise<Found> {
  const out = found();
  if (G.arena.room !== 'library') enterRoom('library');
  await lab.until(() => G.arena.room === 'library', 600, 'never got into the library');
  await lab.step(15);
  // (held at his table, where he's talked to across it, so each run is the same)
  const room = G.arena.rooms!.library;
  const rounds = room.rounds?.();
  if (rounds) rounds.hold = true;
  const him = villageObject('scholar')!;
  await stand(lab, him.stand, Math.atan2(him.at[0] - him.stand[0], him.at[1] - him.stand[1]));
  await useByE(lab, him, out.problems);
  if (!talkOpen() || !await revealed(lab)) {
    out.problems.push('quest: Hollis’s talk never offered its replies for the hand-in');
    return out;
  }
  const hand = replyWith('found all ten');
  if (!hand.button) {
    out.problems.push('quest: no hand-in reply once every page is found');
    return out;
  }
  if (!hand.button.classList.contains('quest')) out.problems.push('quest: the hand-in reply carries no quest mark');
  await lab.step(1, () => ({ keys: [String(hand.index + 1)] }));
  if (!await revealed(lab)) out.problems.push('quest: Hollis’s hand-in words never showed');
  for (let i = 0; i < OFFER_MOST && (rounds?.offered ?? 0) < 1; i++) await lab.step(1);
  await lab.step(20);
  const gift = room.group.getObjectByName('library circlet');
  const folk = room.folk?.()?.root;
  out.lines.push(`hand-in: his arm out ${((rounds?.offered ?? 0) * 100).toFixed(0)}%, the circlet ${gift?.visible ? 'on his hand' : 'NOT shown'}`);
  if (!gift?.visible || !folk) out.problems.push('quest: no circlet in Hollis’s hand as he gives it');
  else {
    if (canary) {
      gift.rotateY(Math.PI);
      gift.position.y += CANARY_LIFT;
    }
    const wrong = onHisPalm(gift, folk, G.player.pos, out.lines);
    const tagged = canary ? wrong.map((p) => `${p} (canary)`) : wrong;
    out.problems.push(...tagged);
    if (canary && wrong.length < 2) out.problems.push('quest: the circlet turned and lifted off his palm went unseen (canary missed)');
    if (canary) {
      gift.position.y -= CANARY_LIFT;
      gift.rotateY(Math.PI);
    }
    // (clear of his table and book: nothing of it on them or in them)
    const under = restOf(gift, surfacesOf(room.group, gift, [folk]), () => true);
    out.lines.push(`  over his table: ${restLine(under)}${under.sunk > 0 ? `, into ${under.sunkInto}` : ''}`);
    if (under.sunk > 0 || under.lowest < CLEAR_OF_TABLE) {
      out.problems.push(`quest: the circlet in Hollis’s hand reaches into what’s under it (${restLine(under)})`);
    }
    const at = new THREE.Box3().setFromObject(gift).getCenter(new THREE.Vector3());
    out.moments.push(lab.picture('quest-handin-close', ['above', 'left'], ['Hollis holds the circlet out on his palms'],
      { at, distance: 0.8 }));
  }
  // (as the player sees it with the talk's card up: from above, over his shoulder turned to Hollis, and through his
  // eyes, as Kenneth's own picture was)
  out.moments.push(await lab.screen('quest-handin', ['the hand-in from above: Hollis gives the circlet']));
  // (through his eyes turned to Hollis, as Kenneth's own picture was: over his shoulder his body hides Hollis. The
  // talk holds the mouse's look, so the camera is turned as the lab's set-up turns it)
  const toHollis = Math.atan2(him.at[0] - G.player.pos.x, him.at[1] - G.player.pos.z);
  await viewAs(lab, 'first');
  turnViewTo(toHollis, EYES_DOWN);
  await lab.step(15);
  out.moments.push(await lab.screen('quest-handin-eyes', ['the hand-in through his eyes, the talk’s card up']));
  await viewAs(lab, 'third');
  await lab.step(5);
  const take = replyWith('Take the circlet');
  if (!take.button) {
    out.problems.push('quest: no reply to take the circlet');
    return out;
  }
  await lab.step(1, () => ({ keys: [String(take.index + 1)] }));
  await lab.step(5);
  const card = document.querySelector('#artifact');
  const cardText = card?.textContent ?? '';
  out.lines.push(`artifact card: ${drawn(card) ? 'shown' : 'NOT shown'}; done ${hq.questDone()}`);
  if (!drawn(card)) out.problems.push('quest: no artifact card as the circlet is taken');
  for (const want of ['Hollis’s Circlet', '2%', 'every hero', 'house of records', 'not for wearing', 'Take it to the records', 'Quest complete']) {
    if (!cardText.toLowerCase().includes(want.toLowerCase())) out.problems.push(`quest: the artifact card never says "${want}"`);
  }
  if (!hq.questDone()) out.problems.push('quest: the circlet taken but the hunt not done');
  if (drawn(quest())) out.problems.push('quest: the hunt’s card still shown once it’s done');
  out.moments.push(await lab.screen('quest-artifact', ['the circlet taken: the artifact’s card']));
  await lab.step(1, () => ({ keys: ['enter'] }));
  await lab.step(3);
  if (drawn(card)) out.problems.push('quest: Enter left the artifact card up');
  if (rounds) rounds.hold = false;
  return out;
}

/** The circlet on its cushion and the cushion on its stand in the house of records: each resting on what's under it,
 *  the circlet pressed a little into the plush and no further. Pictured close up from before the cabinet. */
export async function circletOnItsCushion(lab: Lab): Promise<Found> {
  const out = found();
  const display = G.arena.shownGroup().getObjectByName('hollis-circlet');
  if (!display?.visible) {
    out.problems.push('quest: no circlet on its cushion in the house of records once done');
    return out;
  }
  const cushion = display.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh;
  const circlet = display.getObjectByName('circlet')!;
  const onCushion = restOf(circlet, [cushion], () => true);
  const onStand = restOf(cushion, surfacesOf(G.arena.shownGroup(), display), (mesh) => mesh === cushion);
  out.lines.push(`circlet on its cushion: ${restLine(onCushion)}`);
  out.lines.push(`cushion on its stand: ${restLine(onStand)}`);
  out.problems.push(...restProblems('circlet on its cushion', onCushion, { sunk: PLUSH_MOST, level: false }));
  out.problems.push(...restProblems('cushion on its stand', onStand, { sunk: PLUSH_MOST, level: false }));
  // (stood before the cabinet, facing it: the close-up frames the circlet, not the room)
  const at = circlet.getWorldPosition(new THREE.Vector3());
  const middle = G.arena.shownGroup().getWorldPosition(new THREE.Vector3());
  const toHero = middle.clone().sub(at).setY(0).normalize();
  const [sx, sz] = [at.x + toHero.x * 1.3, at.z + toHero.z * 1.3];
  await stand(lab, [sx, sz], Math.atan2(at.x - sx, at.z - sz));
  await lab.step(10);
  out.moments.push(lab.picture('quest-circlet', ['back', 'above'], ['done: Hollis’s Circlet on its cushion'], { at, distance: 0.7 }));
  out.moments.push(lab.picture('quest-circlet-room', ['above'], ['the circlet among the trophies’ stands'], { at, distance: 1.4 }));
  return out;
}
