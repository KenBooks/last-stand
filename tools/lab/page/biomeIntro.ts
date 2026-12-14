// First solo visit, return and skip, through the game's real start and pause actions.
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { CAMERA, RUN } from '../../../src/data/balance';
import { BIOMES, type BiomeId } from '../../../src/data/biomes';
import { INTRO, INTRO_LAB, introPlaying, introTime, introPanels } from '../../../src/game/biomeIntro';
import { forgetIntros, introSeen, SEEN_KEY } from '../../../src/game/biomeIntroSeen';
import { cameraStaged, cameraTargetZoom, cameraZoom, viewMode, viewSettled } from '../../../src/core/renderer';
import { isViewModelActive } from '../../../src/entities/viewModel';
import { drawnSeen } from '../../../src/ui/kit/press';
import { Vec3 } from './sceneApi';
import { drawFrame, lightOf } from './light';
import { canvasOf, readOpaque } from './pixels';

const MOMENTS = [0.3, 2, 4, 6, 8, 9];
const FPS = 60;
const HOLD = Math.ceil(INTRO.skipHold * FPS);
const hudShown = () => !document.querySelector('#hud')?.classList.contains('hidden');

async function begin(lab: Lab, biome: BiomeId, firstPerson = false): Promise<void> {
  await lab.abandonRun();
  await lab.step(3);
  await lab.useView(firstPerson ? 'first' : 'top');
  G.arena.setBiome(biome);
  lab.letWavesCome();
  document.getElementById('btn-start')!.click();
  await lab.until(() => G.mode === 'run', 600, `biomeintro: the run in the ${biome} never began`);
  await lab.step(2);
  if (cameraTargetZoom() !== CAMERA.runZoom) throw new Error(`${biome}: wrong starting zoom`);
  if (introPlaying() && introPanels()?.label.said !== BIOMES[biome].title) {
    throw new Error(`${biome}: unexpected title "${introPanels()?.label.said}"`);
  }
}

async function givenBack(lab: Lab, when: string, problems: string[]): Promise<void> {
  if (document.getElementById('banner')?.classList.contains('hidden')) problems.push(`${when}: no wave banner`);
  await lab.step(70);
  if (!G.player.obj.visible || G.player.seized) problems.push(`${when}: hero still hidden or seized`);
  if (!hudShown() || introPanels()) problems.push(`${when}: HUD or title not restored`);
  if (cameraStaged() || !viewSettled()) problems.push(`${when}: camera not returned`);
  if (viewMode() === 'top' && Math.abs(cameraZoom() - CAMERA.runZoom) > 0.001) {
    problems.push(`${when}: returned to zoom ${cameraZoom()} instead of ${CAMERA.runZoom}`);
  }
  if (viewMode() === 'first' && !isViewModelActive(G.player.model)) problems.push(`${when}: arms missing`);
  if (!(G.run!.timer < RUN.countdown)) problems.push(`${when}: countdown still held`);
}

async function pause(lab: Lab, problems: string[]): Promise<void> {
  const at = introTime();
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(3);
  drawFrame(lab);
  if (!G.paused || introTime() !== at || !drawnSeen(document.querySelector('#btn-resume')!)) {
    problems.push('Pause did not stop the scene with Resume visible');
  }
  await lab.step(1, () => ({ keys: ['escape'] }));
  if (G.paused || !introPlaying()) problems.push('Resume did not return to the scene');
}

async function layouts(lab: Lab, problems: string[]): Promise<void> {
  const original = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  const card = introPanels()!;
  for (const [width, height] of [[1024, 700], [1920, 1080], [844, 390], [1180, 820], [820, 1180], [628, 545]]) {
    await lab.showOn({ width, height, ratio: 1 });
    await lab.step(2);
    drawFrame(lab);
    const title = card.label.rect();
    const prompt = card.prompt.rect();
    if (!title || !prompt || !card.label.seen || !card.prompt.seen ||
      Math.abs(title.x + title.w / 2 - width / 2) > 2 || title.x < 0 || title.w < 50 ||
      prompt.x + prompt.w > width || prompt.y + prompt.h > height ||
      (title.y + title.h > prompt.y && title.x + title.w > prompt.x)) {
      problems.push(`${width}x${height}: title ${JSON.stringify(title)}, prompt ${JSON.stringify(prompt)}`);
    }
  }
  await lab.showOn(original);
}

async function fly(lab: Lab, biome: BiomeId, lines: string[], problems: string[], moments: Pictured[]) {
  await begin(lab, biome);
  if (!introPlaying()) throw new Error(`${biome}: no first visit scene`);
  if (!introSeen(biome) || !(localStorage.getItem(SEEN_KEY) ?? '').includes(biome)) {
    problems.push(`${biome}: visit not saved`);
  }
  const means: number[] = [];
  const position = G.camera.position.clone();
  const look = G.camera.getWorldDirection(new Vec3());
  let peakTurn = 0, peakSpeed = 0, blown = 0, flash = 0, next = 0, hidden = true;
  let lastTime = 0;
  for (let frame = 0; frame < FPS * (INTRO.for + 1) && introPlaying(); frame++) {
    await lab.step(1);
    if (!introPlaying()) break;
    lastTime = introTime();
    hidden &&= !G.player.obj.visible && !hudShown() && cameraStaged() && G.player.seized &&
      G.run!.timer === RUN.countdown && !isViewModelActive(G.player.model);
    const direction = G.camera.getWorldDirection(new Vec3());
    peakTurn = Math.max(peakTurn, look.angleTo(direction) * 180 / Math.PI * FPS);
    peakSpeed = Math.max(peakSpeed, position.distanceTo(G.camera.position) * FPS);
    position.copy(G.camera.position);
    look.copy(direction);
    // Only render frames sampled for brightness or pictures. Two samples span a third of a second.
    if (frame % 10 === 0) {
      const light = lightOf(drawFrame(lab));
      for (const mean of means.slice(-2)) flash = Math.max(flash, Math.abs(mean - light.mean));
      means.push(light.mean);
      blown = Math.max(blown, light.nearWhite);
    }
    if (lastTime >= MOMENTS[next]) {
      // screen() advances the simulation to settle kit assets. Keep the camera sample one frame apart.
      moments.push(await lab.screenNow(`${biome} ${MOMENTS[next]} s`));
      next++;
    }
  }
  if (!hidden) problems.push(`${biome}: hero, HUD, staged camera or countdown changed during the scene`);
  if (introPlaying() || lastTime < INTRO.for - 0.05 || next !== MOMENTS.length) {
    throw new Error(`${biome}: scene ended at ${lastTime}s, captured ${next} moments`);
  }
  if (!(peakSpeed > 0.5 && peakSpeed < 9 && peakTurn < 45)) problems.push(`${biome}: stalled or abrupt camera`);
  if (blown > 0.02 || flash > 0.25 || Math.max(...means) < 0.01) problems.push(`${biome}: brightness out of range`);
  lines.push(`${biome}: ${means.length} samples, ${peakTurn.toFixed(1)} deg/s, ${peakSpeed.toFixed(1)} m/s, ` +
    `${(100 * blown).toFixed(2)}% white, largest brightness step ${(100 * flash).toFixed(1)}%`);
  await givenBack(lab, biome, problems);
  await begin(lab, biome);
  if (introPlaying()) problems.push(`${biome}: scene repeated`);
}

async function skip(lab: Lab, biome: BiomeId, canary: boolean, problems: string[], lines: string[]) {
  await lab.reduceMotion(true);
  forgetIntros();
  await begin(lab, biome, true);
  if (!introPlaying() || viewMode() !== 'first') throw new Error(`${biome}: no first-person skip test`);
  const at = G.camera.position.clone();
  const look = G.camera.getWorldDirection(new Vec3());
  await lab.step(110);
  if (biome === 'forest') await layouts(lab, problems);
  await pause(lab, problems);
  await lab.step(100);
  if (isViewModelActive(G.player.model) || G.camera.position.distanceTo(at) > 0.001 ||
    G.camera.getWorldDirection(new Vec3()).angleTo(look) > 0.001) {
    problems.push(`${biome}: reduced motion moved or showed first-person arms`);
  }
  const key = () => ({ keys: ['e'] });
  await lab.step(30, key);
  await lab.step(1);
  const touch = biome === 'forest';
  if (touch) await lab.touchDown({ x: innerWidth * 0.8, y: innerHeight * 0.7 });
  else await lab.keyDown('KeyE');
  INTRO_LAB.deaf = canary;
  let frames = 0;
  while (introPlaying() && frames < HOLD + 4) {
    await lab.step(1, touch ? undefined : key);
    frames++;
  }
  if (touch) await lab.touchUp();
  else await lab.keyUp('KeyE');
  INTRO_LAB.deaf = false;
  const control = touch ? 'touch' : 'E';
  const skipped = !introPlaying() && Math.abs(frames - HOLD) <= 1;
  if (canary) {
    if (!introPlaying()) problems.push(`${biome}: missed the ignored hold canary`);
    else lines.push(`${biome}: caught ignored ${control} hold, left via pause`);
    await lab.abandonRun();
    if (introPlaying() || cameraStaged() || !hudShown()) problems.push(`${biome}: leaving did not restore lobby`);
    INTRO_LAB.on = false;
    await lab.setup({ fresh: true });
    INTRO_LAB.on = true;
  } else {
    if (!skipped) problems.push(`${biome}: bad ${control} hold (${frames} frames)`);
    lines.push(`${biome}: ${control} held ${(frames / FPS).toFixed(2)}s, first person, reduced motion`);
    await givenBack(lab, `${biome} skip`, problems);
  }
  await lab.reduceMotion(false);
}

/** Record the game's canvas every other simulation frame, including the glide back to the hero. */
export async function filmIntros(lab: Lab): Promise<Report> {
  const send = (window as Window & {
    __labIntroFrame?: (biome: BiomeId, index: number, jpeg: string) => Promise<void>;
  }).__labIntroFrame;
  if (!send) throw new Error('biomeintro: missing film writer');
  const frames = Math.round((INTRO.for + 1.8) * FPS / 2);
  const area = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const drawing = lab.drawing;
  const lines: string[] = [];
  await lab.setup({ fresh: true });
  await lab.reduceMotion(false);
  forgetIntros();
  INTRO_LAB.on = true;
  try {
    for (const biome of ['crypt', 'forest'] as const) {
      lab.drawing = true;
      await begin(lab, biome);
      if (!introPlaying() || G.arena.biome !== biome) throw new Error(`${biome}: no scene to film`);
      for (let index = 0; index < frames; index++) {
        if (index) await lab.step(2);
        if (index < INTRO.for * FPS / 2 - 1 && !introPlaying()) throw new Error(`${biome}: scene cut short`);
        const jpeg = canvasOf(readOpaque(area)).toDataURL('image/jpeg', 0.95);
        await send(biome, index, jpeg.slice(jpeg.indexOf(',') + 1));
      }
      if (introPlaying() || !viewSettled() || !hudShown()) throw new Error(`${biome}: no return to play`);
      lines.push(`${biome}: ${frames} frames at 30 fps in biomeintro-film`);
    }
  } finally {
    lab.drawing = drawing;
    INTRO_LAB.on = false;
    await lab.reduceMotion(true);
  }
  return { text: lines.join('\n'), problems: [] };
}

/** Both real countdowns, a second visit, first-person view, pause, keyboard and touch. */
export async function biomeIntro(lab: Lab, canary: boolean): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  await lab.setup({ fresh: true });
  await lab.reduceMotion(false);
  forgetIntros();
  INTRO_LAB.on = true;
  try {
    for (const biome of ['crypt', 'forest'] as const) {
      if (!canary) {
        await fly(lab, biome, lines, problems, moments);
        await skip(lab, biome, false, problems, lines);
      }
      await skip(lab, biome, true, problems, lines);
    }
  } finally {
    INTRO_LAB.on = false;
    INTRO_LAB.deaf = false;
    await lab.reduceMotion(true);
  }
  return { text: lines.join('\n'), problems, moments };
}
