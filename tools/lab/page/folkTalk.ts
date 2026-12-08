// tools/lab `folktalk`: every one of the village's folk talked to, as the player sees each card open. Each is stood by
// in his own room and talked to by E; his card is pictured as it opens and once its replies are offered, then one
// answer deeper (Hollis's hunt, Bertram's house, Odo asked of a curio on his stand). The report lists what each says
// and offers, and the frames from E to the replies: they must come with the card (`AT_ONCE`), what he says short
// (`MOST_CHARS`). It reads the page alone past opening the talk, so it runs on a tree whose lines still come one by
// one, for its pictures beside this one's. `--canary` holds the replies back, which must be found.
import { boxOf, realWait, type Lab, type Pictured, type Report } from './lab';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { enterRoom } from '../../../src/game/rooms';
import { askAbout, shopShows } from '../../../src/game/decorShop';
import { SPEAKERS } from '../../../src/data/talk';
import { talkNode, talkOpen } from '../../../src/ui/screens/talk/talk';
import { toVillage } from './village';
import { stand, useByE, viewAs } from './houses';
import { portraitWaited } from './uiTalk';
import type { FolkId } from '../../../src/ui/guide/folkPortraits';
import type { RoomId } from '../../../src/data/houses';

export interface FolkTalkOptions { canary: boolean }

/** the most frames from E to the replies (the card's own fade) */
const AT_ONCE = 3;
/** the most letters one of his answers runs to (a quest's briefing, with its objective and reward, the longest) */
const MOST_CHARS = 240;
/** the most frames waited for replies that come late */
const LATE_MOST = 900;

interface Folk { id: string; room: RoomId; face: FolkId; name: string; deeper: string }

const FOLK: readonly Folk[] = [
  { id: 'scholar', room: 'library', face: 'scholar', name: 'hollis', deeper: 'Quest' },
  { id: 'keeper', room: 'tavern', face: 'bertram', name: 'bertram', deeper: 'place' },
  { id: 'shopCounter', room: 'merchant', face: 'odo', name: 'odo', deeper: 'curios' },
];

const says = (): string[] => [...document.querySelectorAll('#talk .tk-says p')].map((p) => p.textContent ?? '');
const replies = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>('#talk .tk-reply')];
const offered = (): string => replies().map((b) => b.querySelector('.tx')?.textContent ?? '').join(' | ');

/** The card as it stands, written down and pictured; what's wrong with it. */
async function shown(lab: Lab, name: string, frames: number, out: Report & { moments: Pictured[] }, lines: string[]): Promise<void> {
  const text = says();
  lines.push(`${name} ("${talkNode()}", replies after ${frames} frames)`, ...text.map((t) => `  says: ${t}`),
    `  offers: ${offered()}`);
  const long = text.join(' ').length;
  if (long > MOST_CHARS) out.problems.push(`folktalk: ${name} says ${long} letters (at most ${MOST_CHARS})`);
  if (frames > AT_ONCE) out.problems.push(`folktalk: ${name}'s replies came ${frames} frames on (at most ${AT_ONCE})`);
  const box = boxOf(document.querySelector('#talk .tk-box')!);
  if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) {
    out.problems.push(`folktalk: ${name}'s card leaves the window`);
  }
  // (the replies' fade in)
  await lab.step(30);
  out.moments.push(await lab.screen(name));
}

/** Frames until replies are offered, from what was just pressed; Space pressed past the first second, as a player
 *  impatient with lines still coming would. */
async function untilOffered(lab: Lab): Promise<number> {
  let frames = 0;
  while (!replies().length && frames < LATE_MOST) {
    await lab.step(1, () => (frames === 60 ? { keys: ['space'] } : {}));
    frames++;
  }
  return frames;
}

export async function folkTalk(lab: Lab, options: FolkTalkOptions): Promise<Report> {
  await toVillage(lab);
  lab.drawing = true;
  const lines: string[] = [];
  const out = { text: '', problems: [] as string[], moments: [] as Pictured[] };
  // (a hero deep enough in that Hollis has his hunt to offer, who's never talked to anyone)
  delete G.profile.talk;
  Object.assign(G.profile.records, { runs: 3, bestWave: 12, banked: 1 });
  await viewAs(lab, 'third');
  for (const f of FOLK) {
    enterRoom(f.room);
    await lab.until(() => G.arena.room === f.room, 600, `${f.room} never opened`);
    await lab.step(30);
    const rounds = G.arena.rooms?.library?.rounds?.();
    if (rounds && f.room === 'library') rounds.hold = true;
    const him = villageObject(f.id)!;
    await stand(lab, him.stand, Math.PI);
    await lab.step(180);
    await portraitWaited(lab, f.face);
    await realWait(50);
    await useByE(lab, him, out.problems);
    if (!talkOpen()) { out.problems.push(`folktalk: E at ${f.name} opened no talk`); continue; }
    const hold = options.canary ? document.querySelector<HTMLElement>('#talk .tk-replies') : null;
    const held = hold ? [...hold.children] : [];
    if (hold) hold.replaceChildren();
    // (a card half a second on: what the player first meets)
    if (!replies().length) {
      await lab.step(30);
      if (!replies().length) out.moments.push(await lab.screen(`${f.name}-first-half-second`));
    }
    const waited = hold ? LATE_MOST : await untilOffered(lab);
    if (hold) hold.replaceChildren(...held);
    await shown(lab, `${f.name}-opens`, waited, out, lines);
    // --- one answer deeper ---
    if (f.id === 'shopCounter') {
      await lab.step(1, () => ({ keys: ['escape'] }));
      await lab.step(10);
      const spot = shopShows().findIndex((d) => d !== null);
      askAbout(spot);
      await useByE(lab, him, out.problems);
      await shown(lab, 'odo-asked-of-a-curio', await untilOffered(lab), out, lines);
    } else {
      const next = replies().find((b) => (b.querySelector('.tx')?.textContent ?? '').includes(f.deeper));
      if (!next) out.problems.push(`folktalk: ${f.name} offers nothing with "${f.deeper}"`);
      else {
        await lab.clickOn(next);
        await shown(lab, `${f.name}-answer`, await untilOffered(lab), out, lines);
      }
    }
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(10);
  }
  const unlisted = Object.keys(SPEAKERS).filter((id) => !FOLK.some((f) => f.id === id));
  if (unlisted.length) out.problems.push(`folktalk: not talked to: ${unlisted.join(', ')}`);
  if (options.canary) {
    const caught = out.problems.some((p) => p.includes('replies came'));
    lines.push(`canary: replies held back ${caught ? 'caught' : 'went unseen'}`);
    return { ...out, text: lines.join('\n'), problems: caught ? [] : ['folktalk: the canary went unseen'] };
  }
  return { ...out, text: lines.join('\n') };
}
