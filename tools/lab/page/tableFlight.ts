// A real E press, camera arrival, a mouse crossing the badge and a return
// to play. Use the same views and kit hit tests the player sees.
import { G } from '../../../src/state';
import { cameraStaged } from '../../../src/core/renderer';
import { backToWarTable } from '../../../src/game/rooms';
import { setWarMode, warChallenge } from '../../../src/game/warTable';
import { seedTableRecords } from '../../../src/dev/pr1377';
import { villageCardOf } from '../../../src/ui/villageCard';
import { tablePins } from '../../../src/world/warTablePins';
import { HOUSE_OBJECTS } from '../../../src/data/houses';
import { boxOf, middleOf, type Lab, type Pictured, type Report } from './lab';

export async function tableFlight(lab: Lab, canary: boolean, film = false): Promise<Report> {
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [];
  const table = HOUSE_OBJECTS.find(o => o.id === 'warTable')!;
  const centre = (selector: string) => middleOf(document.querySelector(selector)!);
  const hero = G.player;
  backToWarTable(hero.slot);
  await lab.until(() => G.arena.room === 'records', 300, 'no Homestead');
  seedTableRecords();
  setWarMode('challenge');
  await lab.step(310);
  await lab.reduceMotion(false);
  let frame = 0;
  async function play(n: number) {
    for (let i = 0; i < n; i++, frame++) {
      await lab.step(1);
      if (film && frame % 3 === 0) moments.push(await lab.screenNow('plan-' + String(frame / 3).padStart(3, '0')));
    }
  }
  await play(12);
  const start = G.camera.position.clone();
  await lab.step(1, () => ({ keys: ['e'] }));
  await play(32);
  const halfway = G.camera.position.clone();
  await play(54);
  if (!cameraStaged() || villageCardOf()?.use !== 'warTable') problems.push('E missed the table');
  if (halfway.distanceTo(start) < 0.1 || halfway.distanceTo(G.camera.position) < 0.1) problems.push('Camera cut on approach');
  for (const id of ['crypt', 'forest'] as const) {
    const p = tablePins[id].clone();
    p.x += table.at[0];
    p.z += table.at[1];
    p.project(G.camera);
    const b = boxOf(document.querySelector(`#opt-biome [data-b="${id}"]`)!);
    const x = (1 + p.x) * innerWidth / 2 + (canary ? innerWidth : 0);
    const y = (1 - p.y) * innerHeight / 2;
    lines.push(`${id} banner at ${Math.round(x)},${Math.round(y)}`);
    if (x < b.left || x > b.right || y < b.top || y > b.bottom) problems.push(`${id} marker missed its banner`);
  }
  const begin = document.querySelector<HTMLButtonElement>('#btn-start')!;
  if (!begin.disabled || warChallenge() || boxOf(document.querySelector('#war-chals')!).width) problems.push('Challenge picked or open on arrival');
  await play(22);
  await lab.mouseTo(centre('#war-feature'));
  await play(24);
  const chip = centre('.war-chal[data-c="glass"]');
  await lab.mouseTo(chip);
  await play(9);
  await lab.click(chip);
  await play(15);
  if (warChallenge() !== 'glass' || begin.disabled) problems.push('Could not choose a challenge from the badge');
  await lab.mouseTo(centre('#war-modes'));
  await play(20);
  await lab.click(centre('#opt-biome [data-b="forest"]'));
  await play(26);
  if (G.arena.biome !== 'forest') problems.push('Missed Thornwood');
  await lab.mouseTo(centre('#war-record'));
  await play(32);
  await lab.mouseTo(centre('.wr-icon'));
  await play(45);
  await lab.mouseTo(centre('#war-modes'));
  await play(13);
  await lab.step(1, () => ({ keys: ['escape'] }));
  await play(96);
  if (cameraStaged() || !hero.obj.visible || hero.idle || villageCardOf()) problems.push('The table kept the hero or camera');
  const drift = G.camera.position.distanceTo(start);
  lines.push(`Return to hero: ${drift.toFixed(3)} m from start`);
  if (drift > 0.16) problems.push('Camera missed its starting position');
  return { moments, problems, text: lines.join('\n') };
}
