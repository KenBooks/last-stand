// The shop close-up in the room left by its card, including a turn of the screen and a tap to leave.
import { cameraStaged } from '../../../src/core/renderer';
import { goUse, villageObject } from '../../../src/game/village';
import { G } from '../../../src/state';
import { talkOpen } from '../../../src/ui/screens/talk/talk';
import { shopDecor } from '../../../src/world/shopDecor';
import { boundsOf, Vec3 } from './sceneApi.ts';
import { boxOf, type Lab } from './lab';
import { SCREENS } from './decorMenuText';
import { SETTLE, standAt, type Findings } from './decorStand';
import { DECOR_LOOK, screenShown } from './uiScreens';
import { mouseBack, touchMode } from './uiTouch';

/** A turn of the screen must keep the piece in the uncovered area. The canary puts its centre behind the card. */
async function checkView(lab: Lab, found: Findings, canary: boolean): Promise<void> {
  const size = `${innerWidth}x${innerHeight}`;
  const card = boxOf(document.querySelector(DECOR_LOOK.box)!);
  const piece = shopDecor()!.holderAt(1).children.find((child) => child.userData.curio);
  if (!piece) throw new Error('lab: no piece on the east stand');
  const centre = boundsOf(piece).getCenter(new Vec3()).project(G.camera);
  const x = canary ? card.left + 5 : (centre.x + 1) * innerWidth / 2;
  const y = canary ? card.top + 5 : (1 - centre.y) * innerHeight / 2;
  const clear = innerHeight >= innerWidth ? y < card.top : x < card.left;
  if (!cameraStaged() || centre.z >= 1 || !clear || x < 0 || y < 0 || x > innerWidth || y > innerHeight) {
    found.problems.push(`curio outside the free view at ${size}`);
  }
  const result = await screenShown(size, DECOR_LOOK, false, lab);
  found.lines.push(`${size} at ${Math.round(x)},${Math.round(y)}`, ...result.lines);
  found.problems.push(...result.problems);
}

/** Inspect at the east stand, then leave by Back and Escape. Neither should send the hero to the counter. */
export async function inspectStand(lab: Lab, found: Findings, canary: boolean): Promise<void> {
  const stand = villageObject('shopDecor1')!;
  await standAt(lab, stand.stand[0], stand.stand[1], Math.PI, 'top');
  const before = G.player.pos.clone();
  const was = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  goUse(stand);
  await lab.step(60);
  for (const { screen, touch } of [
    { screen: { width: 628, height: 545, ratio: 1.25 }, touch: false },
    { screen: { width: 3840, height: 2160, ratio: 1 }, touch: false },
    { screen: { width: 1280, height: 720, ratio: 3 }, touch: false },
    ...SCREENS,
    { screen: { width: 384, height: 832, ratio: 2 }, touch: true },
    { screen: { width: 360, height: 740, ratio: 2 }, touch: true },
  ]) {
    await lab.showOn(screen);
    if (touch) await touchMode(lab);
    await lab.step(4);
    await checkView(lab, found, canary);
  }
  const back = boxOf(document.querySelector('.dl-back')!);
  await lab.tap({ x: back.left + back.width / 2, y: back.top + back.height / 2 });
  await lab.step(SETTLE);
  const left = (): boolean => !cameraStaged() && G.player.obj.visible && !talkOpen() && !G.player.walkTo
    && before.distanceTo(G.player.pos) < 0.01;
  if (!left()) found.problems.push('Back did not return to the stand');
  await lab.showOn(was);
  await mouseBack(lab);
  goUse(stand);
  await lab.step(SETTLE);
  if (!cameraStaged()) found.problems.push('the close-up did not reopen');
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(SETTLE);
  if (!left()) found.problems.push('Escape did not return to the stand');
}
