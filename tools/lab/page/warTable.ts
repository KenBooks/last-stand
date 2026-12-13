// The War Table shares the training controller. Exercise it after the ordinary training controls on the same page.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { readTrainingOpts } from '../../../src/types';
import { CHALLENGE_IDS, type ChallengeId } from '../../../src/data/challenges';
import { TRIAL } from '../../../src/data/trials';
import { faceCamera } from '../../../src/core/renderer';
import { mistCentre, mistReach, mistWisps } from '../../../src/core/mist';
import { SIGHT } from '../../../src/core/sight';
import { abandonRun, restartTrial, startRun, updateRun } from '../../../src/game/run';
import { recordTrial } from '../../../src/game/trials';
import { challengeEnergyBonus, challengeRewardReady, claimChallengeReward } from '../../../src/game/challengeReward';
import { loadProfile } from '../../../src/loot/profile';
import { hideSummary } from '../../../src/ui/menus';
import { outlinedLook } from '../../../src/ui/overlay/outline';
import { closeArtifact, openArtifact } from '../../../src/ui/screens/artifact/artifact';
import { hurtPlayer } from '../../../src/combat/damage';

function begin(challenge: ChallengeId) {
  startRun(1, true, null, false, readTrainingOpts({ trial: 'gauntlet', challenge }));
  const run = G.run!;
  run.phase = 'fighting';
  run.queue = [];
  run.boss = null;
  return run;
}

/** Check the rules on live foes and the reward on the lab's own save slot. */
export async function checkWarTable(lab: Lab, check: (ok: boolean, problem: string) => void, moments: Pictured[]): Promise<void> {
  hideSummary();
  begin('armoured');
  const foe = lab.spawnFoe('husk', new Vec3(2, 0, 3), { wave: 50 });
  check(foe.takeDamage(100) === 40 && foe.takeDamage(400) === 320, 'armour lost its cap or flat block');
  begin('glass');
  check(lab.spawnFoe('husk', new Vec3(2, 0, 3)).takeDamage(100) === 200, 'glass cannon lost its double damage');

  for (const id of ['sight', 'unseen'] as const) {
    begin(id);
    lab.player.place(new Vec3(0, 0, 0), Math.PI);
    faceCamera(Math.PI);
    const [near, , far] = [[0, -3], [-2, -4], [2, -9]].map(([x, z]) => {
      const shade = lab.spawnFoe('husk', new Vec3(x, 0, z));
      shade.spawning = 0.01;
      Object.assign(shade, { speed: 0 });
      return shade;
    });
    await lab.step(190);
    if (id === 'sight') {
      const edge = Array.from({ length: 64 }, (_, i) => mistReach(6, Math.cos(i), Math.sin(i)));
      check(Math.max(...edge) - Math.min(...edge) > 1.5, 'the mist went back to a circle');
    }
    for (const view of ['top', 'third', 'first'] as const) {
      await lab.useView(view);
      if (id === 'sight') {
        check(!near.inMist && near.obj.visible && far.inMist && !far.obj.visible, `fog in ${view} hid the wrong foes`);
      } else {
        check(near.unseen && near.concealed && near.model.kit.u.uShine.value < 0, `no cloak in ${view}`);
      }
      moments.push(await lab.screen(`war-${id}-${view}`));
    }
    if (id === 'unseen') {
      near.takeDamage(1);
      check(!near.concealed, 'a hit never revealed the foe');
    }
    await lab.useView('top');
    const witch = lab.spawnFoe('witch', new Vec3(4, 0, -7));
    Object.assign(witch, { speed: 0, spawning: 0.01, cd: 100 });
    await lab.step(3);
    const hidden = () => witch.concealed && (id === 'sight'
      ? witch.inMist && !witch.obj.visible && outlinedLook()?.root !== witch.obj
      : witch.model.kit.u.uShine.value < 0);
    const visible = () => !witch.concealed && witch.obj.visible && (id === 'sight'
      ? witch.inMist && outlinedLook()?.root === witch.obj
      : witch.model.kit.u.uShine.value >= 0);
    check(hidden(), `${id} showed an idle shooter`);
    witch.cd = 0;
    await lab.until(() => witch.action?.name === 'attack', 120, 'witch never started aiming');
    witch.cd = 100;
    await lab.step(12);
    check(visible() && far.concealed, `${id} revealed the wrong foes while aiming`);
    moments.push(await lab.screen(`war-${id}-shot`));
    await lab.until(() => !!witch.action?.events[0]?.done, 60, 'witch never fired');
    const shot = G.time;
    await lab.until(() => G.time - shot >= 0.92, 90, 'shot clock stopped');
    check(visible() && far.concealed, `${id} hid the shooter too soon`);
    await lab.until(() => G.time - shot >= 1.05, 20, 'shot clock stopped');
    check(hidden(), `${id} kept the shooter beyond one second`);
    if (id === 'sight') {
      const x = lab.player.pos.x;
      lab.player.place(new Vec3(x + 1, 0, 0), Math.PI);
      await lab.step(4);
      const centre = mistCentre().x;
      check(centre > x && centre < x + 0.8 && mistWisps().x < centre, 'mist jumped or failed to disperse in layers');
      check(Math.abs(centre - SIGHT.uSightFrom.value.x) < 0.01, 'fog and sight rays parted');
      await lab.step(12);
      check(mistCentre().x > centre && mistCentre().x < x + 1, 'mist stopped following the hero');
      await lab.step(48);
      check(Math.abs(mistCentre().x - lab.player.pos.x) < 0.02 && Math.abs(mistWisps().x - lab.player.pos.x) < 0.06,
        'mist failed to settle after the hero stopped');
    }
  }

  const timed = begin('timed');
  timed.waveTime = 61;
  updateRun(0.1);
  check(timed.trialEnd?.won === false && !challengeRewardReady(), 'timeout did not end in a loss');
  const life = lab.player.life;
  hurtPlayer(lab.player, 1e9);
  check(lab.player.life === life, 'a late hit landed after timeout');
  restartTrial();
  check(G.run !== timed && G.run?.clock === 0 && G.run.topts.challenge === 'timed', 'retry lost the rules or clock');
  const final = begin('weak');
  final.wave = TRIAL.gauntlet.waves;
  final.clock = 100;
  updateRun(0.1);
  check(final.trialEnd?.won === true && challengeRewardReady(), 'the first clear never unlocked the medallion');
  hideSummary();
  const base = lab.player.stats.maxEnergy;
  check(challengeEnergyBonus() === 0 && claimChallengeReward() && !claimChallengeReward(), 'incorrect handover');
  check(Math.abs(lab.player.stats.maxEnergy - base * 1.01) < 1e-6, 'first stone did not grant 1% energy');
  recordTrial('weak', 'forest', 90, true, final.wave, 10);
  check(challengeEnergyBonus() === 0.01, 'a repeat charged the medallion twice');
  for (const [index, id] of CHALLENGE_IDS.entries()) {
    if (id !== 'weak') recordTrial(id, 'crypt', 80, true, final.wave, 10);
    const count = index + 1;
    check(challengeEnergyBonus() === count / 100, `wrong energy at stone ${count}`);
    if (![1, 5, CHALLENGE_IDS.length].includes(count)) continue;
    openArtifact('medallion');
    await lab.step(6);
    moments.push(await lab.screen(`medallion-${count}`));
    closeArtifact();
  }
  abandonRun();
  G.profile = loadProfile(G.profile.classId);
  check(challengeEnergyBonus() === 0.1 && !challengeRewardReady(), 'full charge lost on reload');
  startRun(1, false, null, false, timed.topts);
  check(!G.run!.topts.trial, 'a portal carried over table rules');
  check(Math.abs(lab.player.stats.maxEnergy - base * 1.1) < 1e-6, 'full charge missing on the next run');
  abandonRun();
}
