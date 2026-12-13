// A real E press, camera arrival, a mouse crossing the badge and a return
// to play. Use the same views and kit hit tests the player sees.
import { G } from '../../../src/state';
import { engineCanvas } from '../../../src/engine/index';
import { tooltipBox } from '../../../src/ui/tooltip';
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
  const map = { x: innerWidth * 0.53, y: innerHeight * 0.48 };
  const fov = G.camera.fov;
  const initialForest = centre('#opt-biome [data-b="forest"]');
  await lab.mouseTo(map);
  await play(96);
  if (!engineCanvas()?.style.cursor.includes('zoom-in')) problems.push('Missing magnifier over the map');
  if (tooltipBox()) problems.push('Zoom hint appeared before two seconds');
  await play(50);
  if (!tooltipBox() || !document.getElementById('tooltip')?.textContent?.includes('Scroll up')) problems.push('No zoom hint after two seconds');
  await lab.wheel(map, -180);
  await play(28);
  const close = G.camera.fov;
  if (tooltipBox() || close >= fov - 1) problems.push('Wheel did not zoom in and dismiss the hint');
  const forest = centre('#opt-biome [data-b="forest"]');
  // The plaque stops horizontally at the controls. It should still track the forest down the map.
  lines.push(`Thornwood y: ${initialForest.y.toFixed(1)} → ${forest.y.toFixed(1)}`);
  if (forest.y < initialForest.y + 5 || forest.y >= innerHeight) problems.push('Thornwood did not track the lens');
  await lab.wheel(map, -200);
  await lab.wheel(map, -200);
  await play(24);
  const zoomPos = G.camera.position.clone();
  if (!film) moments.push(await lab.screenNow('map-close'));
  await lab.mouseDown(map);
  const drag = (i: number) => ({ x: map.x - i * 9, y: map.y - i * 3 });
  for (let i = 1; i <= 18; i++) {
    await lab.mouseTo(drag(i));
    await play(2);
  }
  await lab.mouseUp(drag(18));
  await play(9);
  const released = G.camera.position.clone();
  lines.push(`Pan: ${(released.x - zoomPos.x).toFixed(3)} m across, ${(released.z - zoomPos.z).toFixed(3)} m down`);
  if (released.x < zoomPos.x + 0.06 || released.z < zoomPos.z + 0.02) problems.push('Map did not follow the drag');
  await lab.mouseTo(map);
  await play(6);
  if (released.distanceTo(G.camera.position) > 0.001) problems.push('Map kept dragging after release');
  await lab.wheel(map, 200);
  await lab.wheel(map, 200);
  await lab.wheel(map, 180);
  await play(26);
  lines.push(`Map FOV: ${fov.toFixed(1)} → ${close.toFixed(1)} → ${G.camera.fov.toFixed(1)}`);
  if (Math.abs(G.camera.fov - fov) > 0.05) problems.push('Wheel did not restore the map');
  await lab.mouseTo(centre('#war-feature'));
  await play(24);
  await lab.wheel(centre('#war-chals'), -100);
  await play(6);
  if (Math.abs(G.camera.fov - fov) > 0.05) problems.push('Scrolling choices zoomed the map');
  await lab.click(centre('.war-chal[data-c="weak"]'));
  await play(9);
  await lab.mouseTo(centre('#war-record'));
  await play(30);
  if (!boxOf(document.querySelector('#war-rows.empty')!).width) problems.push('No time yet missed the first hover');
  if (!film) moments.push(await lab.screenNow('empty-records'));
  await lab.mouseTo(centre('#war-feature'));
  await play(20);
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
