// Meet Bertram by E. Watch the real talk card and the staged camera, including both ways of skipping.
import { boxOf, realWait, type Lab, type Pictured, type Report } from './lab';
import { bertramVoice, welcomeLab } from '../../../src/audio/bertramVoice';
import { canvasOf, readOpaque } from './pixels';
import { stand, useByE, viewAs } from './houses';
import { toVillage } from './village';
import { touchMode } from './uiTouch';
import { G } from '../../../src/state';
import { BREW_IDS, BREWS, KEEPER_WELCOME } from '../../../src/data/tavern';
import { cameraStaged, faceCamera } from '../../../src/core/renderer';
import { enterRoom } from '../../../src/game/rooms';
import { villageObject } from '../../../src/game/village';
import { closeTalk, talkAnswerable, talkOpen } from '../../../src/ui/screens/talk/talk';

const mouth = () => G.arena.rooms?.tavern.keeper?.()?.root.getObjectByName('keeper mouth');
const skip = () => document.querySelector<HTMLElement>('#talk .tk-skip:not(.hidden)');
const caption = () => document.querySelector('#talk .tk-caption div')?.textContent;

function checkCard(when: string, problems: string[]): void {
  const drinks = document.querySelector('#talk .tk-replies')?.textContent ?? '';
  if (!talkAnswerable() || skip() || mouth() || cameraStaged() || G.player.idle || !G.player.obj.visible
    || !BREW_IDS.every(id => drinks.includes(BREWS[id].def.name))) {
    problems.push(`${when}: missing drinks or camera or hero still staged`);
  }
}

function checkCaption(problems: string[]): void {
  const button = skip();
  if (!button) throw new Error('No skip button');
  const text = boxOf(document.querySelector('#talk .tk-caption')!);
  const hit = boxOf(button);
  if (text.width <= 0 || text.left < 0 || text.right > innerWidth || text.bottom > innerHeight ||
      (text.right > hit.left && text.bottom > hit.top && text.top < hit.bottom) ||
      hit.right > innerWidth || hit.bottom > innerHeight || hit.height < 35) {
    problems.push(`${innerWidth}×${innerHeight}: caption ends at ${text.right}, skip at ${hit.left}, ${hit.height}px`);
  }
}

/** Full scene, repeat visit and skips. The canary forgets the visit just before reopening the card. */
export async function meetKeeper(lab: Lab, options: { canary: boolean; film: boolean }): Promise<Report> {
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const lines: string[] = [];
  const send = (window as Window & {
    __keeperFrame?: (index: number, jpeg: string) => Promise<void>;
  }).__keeperFrame;
  if (options.film && !send) throw new Error('Missing film writer');
  const area = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  let index = 0;
  async function record(): Promise<void> {
    if (!send) return;
    const jpeg = canvasOf(readOpaque(area)).toDataURL('image/jpeg', 0.93);
    await send(index++, jpeg.slice(jpeg.indexOf(',') + 1));
  }
  await toVillage(lab);
  if (send) document.getElementById('dev-tab')?.classList.add('hidden');
  await viewAs(lab, 'third');
  enterRoom('tavern');
  await lab.until(() => G.arena.room === 'tavern', 600, 'tavern never opened');
  const keeper = villageObject('keeper')!;
  await stand(lab, keeper.stand, Math.PI / 2);
  faceCamera(Math.PI / 2);
  await lab.step(160);
  await lab.reduceMotion(false);
  lab.drawing = true;
  delete G.profile.talk?.keeper;
  await lab.step(8);
  const place = G.player.pos.clone();
  welcomeLab.fixed = true;
  await useByE(lab, keeper, problems);
  const start = G.time;
  if (!talkOpen() || !cameraStaged() || !skip()) throw new Error('First conversation missed the welcome');
  const eye = G.camera.position.clone();
  const screen = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  let seen = 0;
  const poses = [[0.56, true], [1.85, false], [3.5, true], [4.4, false], [16.68, true], [20.4, false]] as const;
  let pose = 0;
  while (G.time - start < KEEPER_WELCOME.end + 1.4) {
    await record();
    if (pose < poses.length && G.time - start >= poses[pose][0]) {
      const [at, speaking] = poses[pose++];
      if (mouth()?.visible !== speaking) problems.push(`Wrong mouth pose at ${at}s`);
    }
    const cue = KEEPER_WELCOME.lines[seen];
    if (cue && G.time - start >= cue.at + 0.65) {
      if (caption() !== cue.words || !cameraStaged() || talkAnswerable()) problems.push(`Bad cue ${seen}`);
      checkCaption(problems);
      lines.push(`${(G.time - start).toFixed(2)} s  ${caption()}`);
      if (!send) moments.push(await lab.screen(`cue-${seen}`));
      seen++;
      if (!send && seen === KEEPER_WELCOME.lines.length) {
        const sizes = [[1024, 700], [1920, 1080], [844, 390], [1180, 820], [820, 1180], [384, 832], [360, 740]];
        for (const [width, height] of sizes) {
          await lab.showOn({ width, height, ratio: 1 });
          await lab.step(4);
          checkCaption(problems);
        }
        await lab.showOn(screen);
      }
    }
    await lab.step(2);
  }
  if (seen !== KEEPER_WELCOME.lines.length || G.player.pos.distanceTo(place) > 0.02) {
    problems.push('Missing cue or hero moved during the welcome');
  }
  checkCard('natural finish', problems);
  if (!send) moments.push(await lab.screen('drinks'));
  await lab.step(1, () => ({ keys: ['escape'] }));
  for (let frame = 0; frame < 24; frame++) {
    await lab.step(2);
    await record();
  }
  if (talkOpen() || eye.distanceTo(G.camera.position) < 0.1) problems.push('Never returned to play');
  if (send) lines.push(`${index} frames at 30 fps`);
  if (options.canary) delete G.profile.talk?.keeper;
  await useByE(lab, keeper, problems);
  if (options.canary) {
    if (!cameraStaged() || talkAnswerable()) problems.push('Forgotten visit went undetected');
    else lines.push('Caught the repeated greeting');
  } else checkCard('return', problems);
  closeTalk();
  welcomeLab.fixed = false;
  await lab.press('KeyJ');
  const voice = bertramVoice();
  for (let i = 0; i < 60 && voice.time(0) < 0.08; i++) await realWait(20);
  if (voice.time(0) < 0.08) problems.push('Voice failed to decode or play');
  else lines.push('Voice playback advanced independently of the game clock');
  voice.stop();
  await lab.reduceMotion(true);
  await viewAs(lab, 'first');
  for (const by of ['space', 'touch']) {
    delete G.profile.talk?.keeper;
    await lab.step(4);
    await useByE(lab, keeper, problems);
    if (!skip() || !cameraStaged()) throw new Error(`No greeting for ${by}`);
    const startEye = G.camera.position.clone();
    await lab.step(30);
    if (G.camera.position.distanceTo(startEye) > 0.001) problems.push('Reduced motion moved the opening shot');
    if (by === 'touch') {
      await touchMode(lab);
      const hit = boxOf(skip()!);
      await lab.tap({ x: hit.left + hit.width / 2, y: hit.top + hit.height / 2 });
    } else await lab.step(1, () => ({ keys: [by] }));
    await lab.step(5);
    checkCard(by, problems);
    closeTalk();
  }
  lines.push('Checked return, first-person reduced motion, Space and touch');
  return { text: lines.join('\n'), problems, moments };
}
