// A real E press, camera arrival, a mouse crossing the badge and a return
// to play. Use the same views and kit hit tests the player sees.
import { G } from '../../../src/state';
import { Mesh, Vec3 } from '../../../src/engine/api/index.ts';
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

// What the model draws in either hand, independent of the equipped inventory.
export function carriedParts(hero: typeof G.player): number {
  const { joints, hands } = hero.model;
  if (!joints || !hands) return 0;
  let count = 0;
  for (const joint of [joints.handL, joints.handR]) {
    for (const item of joint.children) {
      if (item === hands.L.vis || item === hands.R.vis) continue;
      item.traverseVisible(node => { if (node instanceof Mesh) count++; });
    }
  }
  return count;
}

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
  let heroHidden = false;
  async function play(n: number, keys: string[] = []) {
    for (let i = 0; i < n; i++, frame++) {
      await lab.step(1, () => ({ keys }));
      if (!hero.obj.visible) heroHidden = true;
      if (film && frame % 3 === 0) moments.push(await lab.screenNow('plan-' + String(frame / 3).padStart(3, '0')));
    }
  }
  await play(12);
  const start = G.camera.position.clone();
  const armed = carriedParts(hero);
  await lab.step(1, () => ({ keys: ['e'] }));
  await play(32);
  const halfway = G.camera.position.clone();
  await play(54);
  if (!cameraStaged() || villageCardOf()?.use !== 'warTable') problems.push('E missed the table');
  const emptyHands = carriedParts(hero);
  if (emptyHands || (hero.gear.weapon && !armed)) problems.push('Could not verify the hero put down carried gear');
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
  const map = { x: innerWidth * 0.49, y: innerHeight * 0.48 };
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
  if (!film) moments.push(await lab.screenNow('map-close'));
  const study = async (name: string) => {
    for (let i = 0; i < 4; i++) {
      await lab.wheel(map, -212);
      await play(7);
    }
    await play(22);
    const slope = -G.camera.getWorldDirection(new Vec3()).y;
    const crypt = boxOf(document.querySelector('#opt-biome [data-b="crypt"]')!);
    const wood = boxOf(document.querySelector('#opt-biome [data-b="forest"]')!);
    lines.push(`${name} pitch ${(Math.asin(slope) * 180 / Math.PI).toFixed(1)}°, FOV ${G.camera.fov.toFixed(1)}°`);
    if (slope > 0.65 || G.camera.fov > close * 0.42) problems.push('Could not get close to ' + name);
    if (crypt.top < innerHeight * 0.15 || wood.bottom > innerHeight * 0.85
      || (wood.left < crypt.right && wood.top < crypt.bottom)) problems.push('Crowded markers at ' + name);
    if (!film) moments.push(await lab.screenNow(name));
    if (name === 'pines') {
      const start = G.camera.position.clone();
      const orbit = async (dx: number, dy: number, steps: number) => {
        const to = (i: number) => ({ x: map.x + innerWidth * dx * i / steps, y: map.y + innerHeight * dy * i / steps });
        await lab.mouseDown(map, 'right');
        for (let i = 1; i <= steps; i++) {
          await lab.mouseTo(to(i));
          await play(2);
        }
        await lab.mouseUp(to(steps), 'right');
        await play(9);
        const dir = G.camera.getWorldDirection(new Vec3());
        const yaw = Math.atan2(-dir.x, -dir.z) * 180 / Math.PI, pitch = Math.asin(-dir.y) * 180 / Math.PI;
        lines.push(`Orbit ${yaw.toFixed(1)}°, tilt ${pitch.toFixed(1)}°`);
        if (Math.abs(yaw) > 60.1 || pitch < 25.8 || pitch > 76.5) problems.push('Orbit exceeded the stops');
        return { yaw, pitch };
      };
      const turned = await orbit(0.22, -0.14, 16);
      if (turned.yaw > -30 || turned.pitch < 45) problems.push('Right drag did not turn and tilt');
      if (!film) {
        moments.push(await lab.screenNow('orbit'));
        const top = await orbit(0.46, -0.43, 4);
        if (top.yaw > -59 || top.pitch < 75) problems.push('Missed upper stops');
        const down = await orbit(-0.46, 0.47, 4);
        if (down.pitch > 31) problems.push('Could not lower the lens');
        await orbit(-0.46, 0.18, 4);
      }
      const rotated = G.camera.position.clone();
      await lab.mouseTo(map);
      await play(6);
      if (start.distanceTo(rotated) < 0.1 || rotated.distanceTo(G.camera.position) > 0.001) problems.push('Orbit missed or kept turning after release');
    }
    for (let i = 0; i < 4; i++) await lab.wheel(map, 212);
    await play(24);
  };
  await study('cottages');
  const beforeDrag = G.camera.position.clone();
  await lab.mouseDown(map);
  const drag = (i: number) => ({ x: map.x - i * 9, y: map.y - i * 3 });
  for (let i = 1; i <= 18; i++) {
    await lab.mouseTo(drag(i));
    await play(2);
  }
  await lab.mouseUp(drag(18));
  await play(9);
  const released = G.camera.position.clone();
  lines.push(`Pan: ${(released.x - beforeDrag.x).toFixed(3)} m across, ${(released.z - beforeDrag.z).toFixed(3)} m down`);
  if (released.x < beforeDrag.x + 0.06 || released.z < beforeDrag.z + 0.02) problems.push('Map did not follow the drag');
  await lab.mouseTo(map);
  await play(6);
  if (released.distanceTo(G.camera.position) > 0.001) problems.push('Map kept dragging after release');
  await play(12, ['a', 'w']);
  await play(8);
  if (G.camera.position.x > released.x - 0.025 || G.camera.position.z > released.z - 0.025) problems.push('W+A did not pan up and left');
  await play(41, ['s', 'd']);
  await play(12, ['d']);
  await play(8);
  if (G.camera.position.x < released.x + 0.1 || G.camera.position.z < released.z + 0.1) problems.push('S+D did not pan down and right');
  await study('pines');
  await lab.wheel(map, 200);
  await lab.wheel(map, 200);
  await lab.wheel(map, 180);
  await play(26);
  lines.push(`Map FOV: ${fov.toFixed(1)} → ${close.toFixed(1)} → ${G.camera.fov.toFixed(1)}`);
  if (Math.abs(G.camera.fov - fov) > 0.05) problems.push('Wheel did not restore the map');
  if (!film) {
    // At the near edge a free tilt to 45 degrees put the lens inside the warrior's hair.
    const low = { x: map.x, y: map.y + innerHeight * 0.18 };
    const start = G.camera.position.clone();
    await lab.mouseDown(map, 'right');
    await lab.mouseTo(low);
    await play(12);
    const eye = G.camera.position;
    const gap = Math.hypot(eye.x - hero.pos.x, eye.z - hero.pos.z, Math.max(0, eye.y - hero.pos.y - 2.06));
    lines.push(`Low tilt clearance: ${gap.toFixed(3)} m`);
    if (eye.distanceTo(start) < 0.04 || gap < 0.32) problems.push('Low tilt missed or intersected the hero');
    await lab.mouseTo(map);
    await lab.mouseUp(map, 'right');
    await play(12);
  }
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
  if (heroHidden) problems.push('The hero disappeared while planning');
  lines.push(`Carried parts: ${armed} → ${emptyHands} → ${carriedParts(hero)}`);
  if (carriedParts(hero) !== armed) problems.push('Carried gear did not return');
  const drift = G.camera.position.distanceTo(start);
  lines.push(`Return to hero: ${drift.toFixed(3)} m from start`);
  if (drift > 0.16) problems.push('Camera missed its starting position');
  return { moments, problems, text: lines.join('\n') };
}
