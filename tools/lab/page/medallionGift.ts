// The real conversation, the medallion rising from Hollis's hands and the artifact card.
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { CHALLENGE_IDS } from '../../../src/data/challenges';
import { TRIAL } from '../../../src/data/trials';
import { enterRoom } from '../../../src/game/rooms';
import { recordTrial } from '../../../src/game/trials';
import { challengeEnergyBonus } from '../../../src/game/challengeReward';
import { villageObject } from '../../../src/game/village';
import { talkAnswerable } from '../../../src/ui/screens/talk/talk';
import { artifactOpen, closeArtifact } from '../../../src/ui/screens/artifact/artifact';
import { handOverOn } from '../../../src/ui/screens/artifact/handOver';
import { hollisHandInTalkMark } from '../../../src/ui/houseMarks';
import { heldMedallionAt } from '../../../src/world/trophies/medallion';
import { Vec3 } from './sceneApi.ts';
import { stand, useByE } from './houses';

export async function medallionGift(lab: Lab, count: number, canary: boolean): Promise<Report> {
  if (!Number.isInteger(count) || count < 1 || count > CHALLENGE_IDS.length) throw new Error('Choose a valid number of clears');
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [];
  for (const id of CHALLENGE_IDS.slice(0, count)) recordTrial(id, 'crypt', 100, true, TRIAL.gauntlet.waves, 20);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  await lab.reduceMotion(false);
  enterRoom('library');
  await lab.until(() => G.arena.room === 'library', 300, 'library never opened');
  const room = G.arena.rooms.library, rounds = room.rounds?.();
  if (rounds) rounds.hold = true;
  const him = villageObject('scholar')!;
  await stand(lab, him.stand, Math.atan2(him.at[0] - him.stand[0], him.at[1] - him.stand[1]));
  await useByE(lab, him, problems);
  await lab.until(talkAnswerable, 600, 'Hollis never offered his gift');
  const take = [...document.querySelectorAll<HTMLButtonElement>('#talk .tk-reply')].find(b => b.textContent?.includes('Take the medallion'));
  if (!take) throw new Error('No medallion reply');
  await lab.step(40);
  const gift = room.group.getObjectByName('library medallion')!;
  if (!gift?.visible) problems.push('Hollis has empty hands');
  const snap = async (name: string) => moments.push(await lab.screen(`gift-${count}-${name}`));
  await snap('offer');
  const wasShown = G.player.obj.visible, wasIdle = G.player.idle;
  take.click();
  const start = performance.now();
  for (const [name, time] of [['palms', 720], ['rise', 1800], ['close', 2850]] as const) {
    await lab.until(() => performance.now() - start >= time, 400, 'handover stalled');
    if (canary && name === 'close') gift.position.x += 2;
    const at = heldMedallionAt(new Vec3())!.project(G.camera);
    lines.push(`${name}: ${at.x.toFixed(2)}, ${at.y.toFixed(2)}`);
    if (G.player.obj.visible || hollisHandInTalkMark()?.label.shown) problems.push(`${name}: hero or prompt in shot`);
    if (name === 'close' && Math.hypot(at.x, at.y) > 0.1) problems.push('close: medallion off centre');
    if (!handOverOn() || !gift.visible || artifactOpen() || Math.abs(at.x) > 0.9 || Math.abs(at.y) > 0.9)
      problems.push(`${name}: gift missing or out of frame`);
    await snap(name);
  }
  await lab.until(artifactOpen, 240, 'no medallion card');
  await lab.step(35);
  await snap('card');
  if (challengeEnergyBonus() !== count / 100) problems.push('wrong energy bonus');
  closeArtifact();
  await lab.step(4);
  if (handOverOn() || G.player.obj.visible !== wasShown || G.player.idle !== wasIdle) problems.push('hero not restored');
  await lab.reduceMotion(reduced);
  return { text: lines.join('\n'), problems, moments };
}
