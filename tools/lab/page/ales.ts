// What `lab ales` reads of Foxrun Red, the tavern's speed beer (data/tavern.ts; from Kenneth: "5% faster walking"):
// asked for by its reply in Bertram's talk, taken up and drunk by E as a player does, then the hero's way over a second
// with W held in a run, with the beer's boost and with it taken off, from the same place.
import { FOXRUN_BOOST } from '../../../src/data/tavern';
import { aleBoost, foxBoost } from '../../../src/game/aleBoost';
import { enterRoom, leaveRoom } from '../../../src/game/rooms';
import { villageObject } from '../../../src/game/village';
import { talkAnswerable } from '../../../src/ui/screens/talk/talk';
import { G } from '../../../src/state';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { boundsOf } from './sceneApi.ts';
import { createKit } from '../../../src/core/materials';
import { buildMug, setMugBrew, setMugFill } from '../../../src/entities/models/flask';
import { cameraOn, shoot, studio } from './studio';
import { stand, useByE, viewAs } from './houses';
import { toVillage } from './village';
import { boxOf, type Lab, type Pictured, type Report } from './lab';
import { choosingAle, lastOffer, pickAle, takeMug, waitingMug } from './takeAle';

const WAIT = 900;
/** frames of W before the way is read (his pace come up to), and frames it's read over */
const UP_TO_PACE = 40, READ = 60;
/** how far off 5% the walk's gain may read */
const SLACK = 0.003;

/** A full mug of each brew side by side as they're made, from the front and from above. */
async function mugPictures(lab: Lab): Promise<Pictured['tiles']> {
  const scene = studio(true), kit = createKit(0xffc27a);
  const mugs = (['ale', 'foxrun'] as const).map((brew, i) => {
    const mug = buildMug(kit);
    setMugBrew(mug, brew);
    setMugFill(mug, 1);
    mug.position.set(i === 0 ? -0.09 : 0.09, 0, 0);
    scene.add(mug);
    return mug;
  });
  scene.updateMatrixWorld(true);
  const both = boundsOf(mugs[0]).union(boundsOf(mugs[1]));
  const shots = [
    { name: 'front', camera: cameraOn(both, [0, 0.25, 1]) },
    { name: 'above', camera: cameraOn(both, [0, 1, 0.8]) },
  ];
  return (await shoot(lab, scene, shots)).tiles;
}

export async function ales(lab: Lab, options: { canary: boolean }): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  for (const boost of [aleBoost, foxBoost]) Object.assign(boost, { waiting: false, waves: 0 });
  await toVillage(lab);
  await viewAs(lab, 'third');
  enterRoom('tavern');
  await lab.until(() => G.arena.room === 'tavern', WAIT, 'ales: the tavern never opened');
  const room = G.arena.rooms!.tavern, tv = room.tavern?.(), him = villageObject('keeper')!;
  if (!tv) return { text: 'no keeper', problems: ['the tavern has no keeper seated'], moments };
  G.player.recomputeStats(G.player.equipped);
  const villagePace = G.player.stats.moveSpeed;

  // --- the talk: both beers offered, every reply within the window; Foxrun Red picked by its number ---
  await stand(lab, him.stand, Math.PI / 2);
  await lab.step(120);
  await useByE(lab, him, problems);
  await lab.until(talkAnswerable, WAIT, 'ales: his lines never all showed');
  // (the lab's slow boot offers a performance report over the screen: out of the pictures)
  document.getElementById('perf-ask')?.remove();
  const card = document.getElementById('talk')!;
  const replies = [...card.querySelectorAll('.tk-reply')];
  const red = replies.findIndex((r) => /Foxrun/.test(r.textContent ?? ''));
  lines.push(`replies: ${replies.map((r) => r.textContent).join(' | ')}`);
  for (const part of [card.querySelector('.tk-box')!, ...replies]) {
    const box = boxOf(part);
    if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) {
      problems.push(`the talk leaves the window: ${(part.textContent ?? '').slice(0, 40)}`);
    }
  }
  moments.push(await lab.screen('talk', ['Bertram\'s replies']));
  if (red < 0) return { text: lines.join('\n'), problems: [...problems, 'no Foxrun Red in his replies'], moments };
  await lab.step(1, () => ({ keys: [String(red + 1)] }));

  await lab.until(() => waitingMug(tv) >= 0, WAIT, 'ales: no mug was served');
  const poured = tv.mugs.get(waitingMug(tv));
  lines.push(`served: mug ${poured.id}, ${poured.brew ?? 'ale'}`);
  if (poured.brew !== 'foxrun') problems.push(`asked for Foxrun Red, served ${poured.brew ?? 'the house ale'}`);

  // --- the two mugs side by side, alone in the studio (the bar's close-ups are too dark to judge them by) ---
  // (away from Bertram for them: his E Talk label is drawn over whatever the engine draws)
  await stand(lab, [him.stand[0] - 3, him.stand[1]], Math.PI / 2);
  await lab.step(3);
  moments.push({ label: 'mugs', tiles: await mugPictures(lab), notes: ['left: the house ale; right: Foxrun Red'] });
  await stand(lab, him.stand, Math.PI / 2);
  await lab.step(3);

  const drink = async (what: string): Promise<void> => {
    await takeMug(lab, tv);
    await lab.until(choosingAle, 90, `ales: no choice for ${what} (${lastOffer})`);
    await pickAle(lab, 'drink');
    await lab.step(90);
    if (what === 'Foxrun Red') moments.push(lab.picture('drinking', ['front'], ['drinking Foxrun Red'], { focus: 'head', distance: 1.5 }));
    await lab.until(() => !G.player.casting?.skill.def.ale, 400, `ales: ${what} never finished`);
    await lab.step(5);
  };
  await drink('Foxrun Red');
  lines.push(`drunk: speed waiting ${foxBoost.waiting}, health waiting ${aleBoost.waiting}; village pace ${G.player.stats.moveSpeed.toFixed(3)} (was ${villagePace.toFixed(3)})`);
  if (!foxBoost.waiting || aleBoost.waiting) problems.push('Foxrun Red drunk, the speed boost alone isn\'t waiting');
  moments.push(await lab.screen('notice-one', ['Foxrun Red waiting for the next run']));
  await stand(lab, him.stand, Math.PI / 2);
  room.serveAle?.(G.player);
  await lab.until(() => waitingMug(tv) >= 0, WAIT, 'ales: no ale was served');
  await drink('the house ale');
  lines.push(`then the house ale: speed waiting ${foxBoost.waiting}, health waiting ${aleBoost.waiting}`);
  if (!foxBoost.waiting || !aleBoost.waiting) problems.push('both beers drunk, both boosts aren\'t waiting');
  document.getElementById('perf-ask')?.classList.add('hidden');
  moments.push(await lab.screen('notice-both', ['both beers waiting for the next run']));

  // --- in a run: the way over a second with W held, with the boost and with it off ---
  leaveRoom();
  await lab.step(10);
  const portal = villageObject('crypt')!;
  await stand(lab, portal.stand, 0);
  await useByE(lab, portal, problems);
  await lab.step(15);
  await lab.clickOn(document.querySelector<HTMLElement>('#btn-start')!);
  await lab.until(() => G.mode === 'run', WAIT, 'ales: the run never began');
  await lab.step(30);
  lines.push(`run: ${foxBoost.waves} waves of speed, ${aleBoost.waves} of health`);
  if (foxBoost.waves !== FOXRUN_BOOST.waves) problems.push(`the run began with ${foxBoost.waves} waves of speed`);
  moments.push(await lab.screen('run', ['in the run, both boosts on the status row']));

  const walk = async (): Promise<{ way: number; stat: number }> => {
    G.run!.timer = 600;
    G.player.walkTo = null;
    G.player.vel.set(0, 0, 0);
    G.player.place(new Vec3(0, 0, 9), 0);
    await lab.step(30);
    await lab.step(UP_TO_PACE, () => ({ keys: ['w'] }));
    const from = G.player.pos.clone();
    await lab.step(READ, () => ({ keys: ['w'] }));
    return { way: Math.hypot(G.player.pos.x - from.x, G.player.pos.z - from.z), stat: G.player.stats.moveSpeed };
  };
  const waves = foxBoost.waves;
  if (options.canary) {
    foxBoost.waves = 0;
    G.player.recomputeStats(G.player.equipped);
  }
  const with_ = await walk();
  foxBoost.waves = 0;
  G.player.recomputeStats(G.player.equipped);
  const without = await walk();
  foxBoost.waves = waves;
  G.player.recomputeStats(G.player.equipped);
  const gain = with_.way / without.way - 1;
  lines.push(`walk over ${(READ / 60).toFixed(0)} s with W held: ${with_.way.toFixed(3)} m with Foxrun Red, ${without.way.toFixed(3)} m without: +${(gain * 100).toFixed(2)}% (his speed stat ${with_.stat.toFixed(3)} and ${without.stat.toFixed(3)})`);
  const caught = Math.abs(gain - FOXRUN_BOOST.speed) > SLACK;
  if (options.canary) {
    lines.push(`canary: ${caught ? 'the missing boost was caught' : 'the missing boost went unseen'}`);
    if (!caught) problems.push('canary: a walk with no boost read as 5% quicker');
  } else if (caught) problems.push(`Foxrun Red walks ${(gain * 100).toFixed(2)}% quicker, not ${FOXRUN_BOOST.speed * 100}%`);
  return { text: lines.join('\n'), problems, moments };
}
