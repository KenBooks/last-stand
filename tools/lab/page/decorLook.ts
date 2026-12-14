// The shop close-up in the room left by its card, including a turn of the screen and a tap to leave.
import { cameraStaged } from '../../../src/core/renderer';
import { DECOR, priceTag } from '../../../src/data/decor';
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
async function checkView(lab: Lab, found: Findings, canary: boolean, spot = 1): Promise<void> {
  const size = `${innerWidth}x${innerHeight}`;
  const card = boxOf(document.querySelector(DECOR_LOOK.box)!);
  const piece = shopDecor()!.holderAt(spot).children.find((child) => child.userData.curio);
  if (!piece) throw new Error(`lab: no piece at stand ${spot}`);
  const centre = boundsOf(piece).getCenter(new Vec3()).project(G.camera);
  const x = canary ? card.left + 5 : (centre.x + 1) * innerWidth / 2;
  const y = canary ? card.top + 5 : (1 - centre.y) * innerHeight / 2;
  const clear = innerHeight >= innerWidth ? y < card.top : x < card.left;
  if (!cameraStaged() || Math.abs(centre.z) >= 1 || !clear || x < 0 || y < 0 || x > innerWidth || y > innerHeight) {
    found.problems.push(`curio outside the free view at ${size}`);
  }
  const result = await screenShown(size, DECOR_LOOK, false, lab);
  found.lines.push(`${size} at ${Math.round(x)},${Math.round(y)}`, ...result.lines);
  found.problems.push(...result.problems);
}

/** Round the shop from the east stand, then back past a bare table. Never walk or start a trade. */
async function browseStands(lab: Lab, found: Findings, canary: boolean): Promise<void> {
  const shop = shopDecor()!;
  const stood = G.player.pos.clone();
  const start = shop.holderAt(1).children.find(child => child.userData.curio)!;
  const original = start.rotation.y;
  await lab.step(8, () => ({ keys: ['r'] }));
  const table = shop.shownAt(0);
  const names: string[] = [];
  try {
    for (const [spot, input] of [[3, 'next'], [2, 'arrowright'], [0, 'd'], [1, 'next'], [2, 'prev']] as const) {
      if (input === 'prev') shop.show(0, null);
      const id = shop.shownAt(spot)!;
      if (input === 'prev') {
        const arrow = boxOf(document.querySelector('.dl-prev')!);
        await lab.tap({ x: arrow.left + arrow.width / 2, y: arrow.top + arrow.height / 2 });
      } else if (input === 'next') {
        if (!canary) await lab.clickOn(document.querySelector<HTMLElement>('.dl-next')!);
      } else await lab.step(1, () => ({ keys: [input] }));
      await lab.step(86);
      const name = document.querySelector('#dl-name')?.textContent;
      names.push(name ?? 'missing');
      if (name !== DECOR[id].name || document.querySelector('#dl-story')?.textContent !== DECOR[id].line
        || document.querySelector('#decor-look .db-tag b')?.textContent !== priceTag(id)) {
        found.problems.push(`browse missed the curio at stand ${spot}`);
      }
      if (stood.distanceTo(G.player.pos) > 0.01 || G.player.obj.visible || G.player.walkTo || talkOpen()) {
        found.problems.push(`browsing moved the hero or opened a talk at stand ${spot}`);
      }
      await checkView(lab, found, false, spot);
    }
    if (start.rotation.y !== original) found.problems.push('browsing left the first piece turned');
    found.lines.push(`around the stands, then back past a bare one: ${names.join(' → ')}`);
  } finally {
    shop.show(0, table);
  }
}

/** Sample the rendered lens, including the old single-frame jump as a canary. */
async function glide(lab: Lab, found: Findings, input: string): Promise<number> {
  const start = G.camera.fov;
  await lab.step(4);
  const early = G.camera.fov;
  await lab.step(6);
  const middle = G.camera.fov;
  await lab.step(24);
  const end = G.camera.fov;
  const first = (early - start) / (end - start);
  const second = (middle - start) / (end - start);
  if (!(first > 0 && first < 0.75 && second > first && second < 1)) {
    found.problems.push(`${input} zoom skipped its glide`);
  }
  found.lines.push(`${input} lens ${[start, early, middle, end].map(v => v.toFixed(2)).join(' → ')}`);
  return end;
}

/** Check the lens and the actual piece with browser input. A pinch must not turn the piece. */
async function inspectControls(lab: Lab, found: Findings, touch: boolean): Promise<void> {
  const piece = shopDecor()!.holderAt(1).children.find(child => child.userData.curio)!;
  const angle = piece.rotation.y;
  const fov = G.camera.fov;
  const at = { x: Math.round(innerWidth * 0.22), y: Math.round(innerHeight * 0.25) };
  const to = { x: at.x + 120, y: at.y };
  if (touch) {
    await lab.touchDown(at);
    await lab.touchMove(to);
    await lab.touchUp();
  } else {
    await lab.mouseDown(at);
    await lab.mouseTo(to);
    await lab.mouseUp(to);
  }
  const turned = piece.rotation.y;
  const mode = touch ? 'touch' : 'mouse';
  if (Math.abs(turned - angle - Math.PI / 2) > 0.03) found.problems.push(`${mode} drag missed a quarter turn`);
  if (touch) {
    await lab.touchDown(at);
    await lab.touchDown(to, 1);
    await lab.touchMove({ ...to, x: to.x + 48 }, 1);
    await lab.touchUp(1);
    await lab.touchUp();
  } else await lab.wheel(at, -120);
  const near = await glide(lab, found, touch ? 'pinch' : 'wheel in');
  if (near >= fov || piece.rotation.y !== turned) found.problems.push(`${mode} zoom failed or turned the piece`);
  if (touch) {
    const out = boxOf(document.querySelector('.dl-out')!);
    await lab.tap({ x: out.left + out.width / 2, y: out.top + out.height / 2 });
  } else await lab.wheel(at, 120);
  const far = await glide(lab, found, touch ? 'button' : 'wheel out');
  if (far <= near) found.problems.push(`${mode} zoom out failed`);
}

/** Inspect at the east stand, then leave by Back and Escape. Neither should send the hero to the counter. */
export async function inspectStand(lab: Lab, found: Findings, canary: boolean): Promise<void> {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  await lab.reduceMotion(canary);
  try {
    await inspectWithMotion(lab, found, canary);
  } finally {
    await lab.reduceMotion(reduced);
  }
}

async function inspectWithMotion(lab: Lab, found: Findings, canary: boolean): Promise<void> {
  const stand = villageObject('shopDecor1')!;
  await standAt(lab, stand.stand[0], stand.stand[1], Math.PI, 'top');
  const before = G.player.pos.clone();
  const was = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  goUse(stand);
  await lab.step(60);
  const piece = shopDecor()!.holderAt(1).children.find(child => child.userData.curio)!;
  const original = piece.rotation.y;
  await inspectControls(lab, found, false);
  const start = piece.rotation.y;
  await lab.step(8, () => ({ keys: ['r'] }));
  if (piece.rotation.y <= start) found.problems.push('R did not turn the curio');
  await lab.step(8, () => ({ keys: ['shiftleft', 'r'] }));
  if (Math.abs(piece.rotation.y - start) > 0.03) found.problems.push('Shift+R did not reverse the turn');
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
  await inspectControls(lab, found, true);
  // Three quarter turns in all. The short way home is another quarter turn in the same direction.
  await lab.touchDown({ x: 90, y: 200 });
  await lab.touchMove({ x: 210, y: 200 });
  await lab.touchUp();
  const beforeBack = piece.rotation.y;
  const back = boxOf(document.querySelector('.dl-back')!);
  await lab.tap({ x: back.left + back.width / 2, y: back.top + back.height / 2 });
  await lab.step(SETTLE);
  const delta = piece.rotation.y - beforeBack;
  const travel = Math.atan2(Math.sin(delta), Math.cos(delta));
  if (!(travel > 0.05 && travel < 1.5)) found.problems.push('curio skipped its short turn back');
  found.lines.push(`Back turned ${travel.toFixed(2)} rad in ${SETTLE} frames`);
  await lab.step(24);
  const left = (): boolean => !cameraStaged() && G.player.obj.visible && !talkOpen() && !G.player.walkTo
    && before.distanceTo(G.player.pos) < 0.01;
  if (!left()) found.problems.push('Back did not return to the stand');
  if (piece.rotation.y !== original) found.problems.push('Back left the piece turned');
  await lab.showOn(was);
  await mouseBack(lab);
  goUse(stand);
  await lab.step(SETTLE);
  if (!cameraStaged()) found.problems.push('the close-up did not reopen');
  await lab.step(8, () => ({ keys: ['r'] }));
  const beforeEscape = piece.rotation.y;
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(SETTLE);
  if (!(piece.rotation.y > original && piece.rotation.y < beforeEscape)) found.problems.push('Escape skipped the turn');
  await lab.step(24);
  if (piece.rotation.y !== original) found.problems.push('Escape left the piece turned');
  if (!left()) found.problems.push('Escape did not return to the stand');
  goUse(stand);
  await lab.step(60);
  await browseStands(lab, found, canary);
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(SETTLE);
  if (!left()) found.problems.push('browsing did not return to the original stand');
  await mouseBack(lab);
}
