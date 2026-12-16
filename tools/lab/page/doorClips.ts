// lab talk --doors. Capture the game playing the lines, including both short lines before the door opens.
import { hush, speaking, speechPose } from '../../../src/audio/speech';
import { effectsOutput } from '../../../src/core/audio';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { enterRoom, roomHere } from '../../../src/game/rooms';
import { holdShare, objectNear, villageObject } from '../../../src/game/village';
import { G } from '../../../src/state';
import { stand } from './houses';
import { realWait, type Lab, type Report } from './lab';
import { toVillage } from './village';
import { recordWalk } from './walkClip';

const rooms = ['merchant', 'tavern', 'library'] as const;
type Venue = typeof rooms[number];

async function inside(lab: Lab, room: Venue): Promise<void> {
  enterRoom(room);
  await lab.until(() => roomHere() === room, 600, room + ' never opened');
  hush('shop');
  const door = villageObject(room + 'Out')!;
  await stand(lab, [door.at[0], door.at[1] - 2.6], 0);
  faceCamera(0);
  settleCamera(G.player.pos);
  lab.drawing = true;
  await lab.step(10);
}

async function walk(lab: Lab, room: Venue): Promise<Report> {
  const door = villageObject(room + 'Out')!;
  const speaker = room === 'merchant' ? 'odo' : room === 'tavern' ? 'bertram' : 'scholar';
  const clock = window.__labClock;
  const start = clock.realNow();
  let previous = start;
  const elapsed = () => (clock.realNow() - start) / 1000;
  const distance = () => door.at[1] - G.player.pos.z;
  const lines: string[] = [];
  const problems: string[] = [];
  let voiced = false;

  async function frame(speed = 0, use = false): Promise<void> {
    const now = clock.realNow();
    if (elapsed() > 16) throw new Error(room + ' exit stuck at ' + distance() + ' m near ' + objectNear()?.id);
    clock.frame = Math.min(50, Math.max(1, now - previous));
    previous = now;
    await lab.step(1, () => ({ stick: [0, -speed / G.player.stats.moveSpeed], keys: use ? ['e'] : [] }));
    voiced ||= speechPose(speaker).open > 0.1;
    if (!roomHere() && speaking()) throw new Error(room + ': voice still playing outdoors');
    await realWait(Math.max(1, 1000 / 30 - (clock.realNow() - now)));
  }

  while (elapsed() < 0.5) await frame();
  for (let i = 0; i < 3; i++) {
    voiced = false;
    const holding = i > 0;
    while (distance() > (holding ? 1.28 : 0.88)) await frame(1.9);
    if (objectNear() !== door) throw new Error(room + ': missed the door');
    lines.push(room + (holding ? ' hold' : ' approach') + ' at ' + elapsed().toFixed(2) + ' s');
    if (holding) {
      if (speaking() || distance() <= 0.95) problems.push(room + ': too close before E');
      while (roomHere() && holdShare() < 0.9) await frame(0, true);
      if (!roomHere() || speaking()) problems.push(room + ': voice did not finish before exit');
      lines.push(room + ' quiet at ' + elapsed().toFixed(2) + ' s');
      if (i === 2) while (roomHere()) await frame(0, true);
    } else {
      const until = elapsed() + (room === 'merchant' ? 2.35 : 1.65);
      while (elapsed() < until) await frame();
    }
    if (i < 2) while (distance() < 2.3) await frame(-1.9);
    if (!voiced) problems.push(room + ': silent approach ' + (i + 1));
  }
  const outside = elapsed();
  lines.push(room + ' outside at ' + outside.toFixed(2) + ' s');
  while (elapsed() < outside + 1.5) await frame(elapsed() - outside > 0.3 ? 1.9 : 0);
  return { text: lines.join('\n'), problems };
}

/** Record each exit separately. The game clock returns to fixed steps between rooms. */
export async function recordDoors(lab: Lab): Promise<Report & { clips: Record<string, string> }> {
  if (G.mode !== 'menu') await toVillage(lab);
  await lab.useView('third');
  const clips: Record<string, string> = {};
  const lines: string[] = [];
  const problems: string[] = [];
  for (const room of rooms) {
    const result = await recordWalk(lab, effectsOutput(), () => inside(lab, room), () => walk(lab, room));
    clips[room] = result.clip;
    lines.push(result.text);
    problems.push(...result.problems);
  }
  return { clips, text: lines.join('\n'), problems };
}
