// The actual village use, measured on the drawn hand and the post it must turn.
import { G } from '../../../src/state';
import { enterRoom } from '../../../src/game/rooms';
import { villageObject, objectNear } from '../../../src/game/village';
import { flippingGlass } from '../../../src/game/hourglass';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { fistOn } from '../../../src/entities/models/hands';
import { measureBody } from '../../../src/entities/models/anatomy';
import { stand, useByE } from './houses';
import { Quat, Vec3, type Node } from './sceneApi.ts';
import type { Lab, Report, Pictured } from './lab';
import { builtRoom } from './roomFrame';

// Compare successive drawn frames. A hand can be on the post in every one of them
// while the elbow (or the wrist about the post) jumps from one solution to another.
function track(node: Node) {
  const p = node.getWorldPosition(new Vec3()), q = node.getWorldQuaternion(new Quat());
  const v = new Vec3(), next = new Vec3(), turn = new Quat();
  let peak = 0, when = 0, spin = 0, at = 0;
  return {
    step(i: number) {
      node.getWorldPosition(next).sub(p);
      const change = next.distanceTo(v) * 1000;
      if (i > 1 && change > peak) { peak = change; when = i; }
      p.add(next);
      v.copy(next);
      node.getWorldQuaternion(turn);
      const angle = turn.angleTo(q) * 180 / Math.PI;
      q.copy(turn);
      if (angle > spin) { spin = angle; at = i; }
    },
    within: (mm: number, degrees: number) => peak <= mm && spin <= degrees,
    report: () => `peak change in step ${peak.toFixed(1)}mm@${when}, turn ${spin.toFixed(1)}deg@${at}`,
  };
}

export async function turnHourglass(lab: Lab, canary: boolean, film = false): Promise<Report> {
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [];
  enterRoom('records');
  await lab.until(() => G.arena.room === 'records', 300, 'no Homestead');
  const glass = builtRoom('records').hourglass!, hero = G.player, o = villageObject('hourglass')!;
  const home = glass.pivot.getWorldPosition(new Vec3());
  for (const view of ['top', 'third', 'first'] as const) {
    await lab.useView(view);
    const table = villageObject('warTable')!;
    faceCamera(Math.PI);
    await stand(lab, table.stand, Math.PI);
    settleCamera(hero.pos);
    await lab.step(view === 'top' ? 200 : 10);
    const before = glass.left, direction = glass.inverted;
    lines.push(`${view}: near ${objectNear()?.id}, stand ${hero.pos.x.toFixed(2)} ${hero.pos.z.toFixed(2)}`);
    if (view === 'top') {
      const point = home.clone().project(G.camera);
      await lab.click({ x: (1 + point.x) * innerWidth / 2, y: (1 - point.y) * innerHeight / 2 });
    } else {
      const map = new Vec3(table.at[0], 1, table.at[1]);
      await lab.step(24, () => ({ sight: map }));
      if (objectNear() !== table) problems.push(`${view}: aiming at the map lost Plan a battle`);
      await lab.step(24, () => ({ sight: home }));
      moments.push(await lab.screenNow(`glass-${view}-prompt`));
      await useByE(lab, o, problems);
    }
    await lab.until(flippingGlass, 260, 'never picked up the hourglass');
    let missed = 0, raised = 0, grips = 0;
    const j = hero.model.joints!, hands = hero.model.hands!;
    const motion = { camera: track(G.camera), glass: track(glass.pivot), right: track(hands.R.vis), left: track(hands.L.vis),
      elbowR: track(j.elbowR), elbowL: track(j.elbowL) };
    for (let i = 1; i <= 270; i++) {
      await lab.step(1);
      if (film && i % 3 === 1) moments.push(await lab.screenNow(`turn-${view}-${String((i - 1) / 3).padStart(3, '0')}`));
      for (const m of Object.values(motion)) m.step(i);
      const body = measureBody(hero.model.joints!, { R: hero.model.hands!.R.vis, L: hero.model.hands!.L.vis });
      for (const side of ['L', 'R']) {
        const p = body[`forearm${side}.pronation`], r = body[`wrist${side}.radial`];
        if (Math.abs(p) > 91 || r < -31 || r > 21) problems.push(`${view} ${i}: ${side} wrist beyond range`);
      }
      if (i >= 47 && i <= 144) {
        const hand = i < 95 ? hero.model.hands!.R : hero.model.hands!.L;
        if (canary && i === 75) hand.vis.position.x += 0.1;
        const grip = fistOn(hand, glass.grip, 0.0044 / hero.model.root.scale.x);
        const gap = Math.hypot(grip.off, Math.abs(grip.along) - 0.052);
        if (gap > 0.012) lines.push(`${view} frame ${i}: gap ${(gap * 1000).toFixed(1)} mm`);
        missed = Math.max(missed, gap);
        raised = Math.max(raised, glass.pivot.getWorldPosition(new Vec3()).y - home.y);
        if (grip.curl > 0.4) grips++;
        if ([48, 82, 95, 108, 141].includes(i)) {
          const pos = glass.pivot.getWorldPosition(new Vec3()).project(G.camera);
          lines.push(`${i}: gap ${(gap * 1000).toFixed(1)} mm, curl ${grip.curl.toFixed(2)}, on screen ${pos.x.toFixed(2)}, ${pos.y.toFixed(2)}`);
          if (!(Math.abs(pos.x) <= 0.93 && Math.abs(pos.y) <= 0.93)) problems.push(`${view}: glass outside view`);
          moments.push(await lab.screenNow(`glass-${view}-${i}`));
        }
      }
    }
    lines.push(`${view}: missed by ${(missed * 1000).toFixed(1)} mm, held ${grips} frames, lift ${raised.toFixed(2)}, sand ${before.toFixed(2)} to ${glass.left.toFixed(2)}`);
    lines.push(Object.entries(motion).map(([key, m]) => key + ' ' + m.report()).join(', '));
    // At 60 Hz the old release spun the wrist by 179 degrees in a single frame
    // and the first-person arms jumped almost half a metre on camera return.
    for (const key of ['left', 'right', 'elbowR', 'elbowL'] as const) {
      if (!motion[key].within(60, 20)) problems.push(`${view}: ${key} jumped`);
    }
    if (!motion.camera.within(30, 4)) problems.push(`${view}: camera jumped`);
    if (!motion.glass.within(2, 5)) problems.push(`${view}: glass jumped`);
    if (!(missed < 0.015 && raised > 0.24 && grips === 98)) problems.push(`${view}: missed grip`);
    if (flippingGlass() || glass.inverted === direction || glass.pivot.getWorldPosition(new Vec3()).distanceTo(home) > 0.001)
      problems.push(`${view}: failed to return inverted`);
    if (Math.abs(1 - before - glass.left) > 0.05) problems.push(`${view}: lost sand`);
    const pouring = glass.left;
    await lab.step(12);
    if (glass.left >= pouring) problems.push(`${view}: sand stopped`);
  }
  glass.advance(61);
  if (glass.left !== 0) problems.push('the glass did not run out');
  glass.turn(1, 0);
  glass.advance(30);
  if (Math.abs(glass.left - 0.5) > 0.001) problems.push('the emptied glass failed to restart');
  return { moments, text: lines.join('\n'), problems };
}
