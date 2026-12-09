// `lab levelcost --levels`: what each quality level's frame takes of the GPU against Low's, the ratios Auto quality
// jumps by (`LEVEL_COST` in src/data/quality.ts). Every level is drawn in turns within one page at one held moment,
// timed by the engine's clock: at its own share of the screen's pixels (the pause menu's Resolution at Auto, each
// level's `sceneShare`), and at all of them and half each way (a Resolution the player fixed, held at every level).
// A level's cost doesn't follow its pixels alone: the MSAA samples a level asks hang on the scene's own pixel ratio
// (`samplesOn` in core/renderer.ts), so at 2880x1800@2 Medium drew 1 sample at every pixel and 4 at half of them,
// and a line through two shares (the first model tried) read Medium's own share at 3.40 ms where it drew 2.6. So each
// case is timed as it's drawn. Levels timed in two pages minutes apart can't be read against each other
// (`commands/levelcost.md`); in turns they can. The canary draws every side as the booted level as it is: it must be
// caught as one frame drawn.
import type { Lab, Report } from './lab';
import type { QualityLevel } from '../../../src/data/quality';
import { LEVEL_COST, QUALITY, QUALITY_ORDER } from '../../../src/data/quality';
import { qualityLevel, useQuality } from '../../../src/core/quality';
import { holdAdaptation } from '../../../src/core/renderer';
import { engineCanvas } from '../../../src/engine/index';
import { G } from '../../../src/state';
import { standAt } from './draws';
import { medianOf } from './gpuTurns';
import { levelDrawn } from './levelDrawn';
import { said, timeSide, type LevelCostOptions, type Side } from './levelCost';

/** The ways a level is drawn: at its own share, or at a share held at every level. */
type Way = 'own' | 1 | 0.5;
const WAYS: Way[] = ['own', 1, 0.5];

/** One side of the turns: a level drawn a way, and its frames. */
interface LevelSide {
  level: QualityLevel;
  way: Way;
  side: Side;
}

/** The level's own share of the screen each way (`sceneShare` in data/quality.ts). */
const ownShare = (level: QualityLevel): number => QUALITY[level].sceneShare;

/** The share a side draws at. */
const shareOf = (one: LevelSide): number => one.way === 'own' ? ownShare(one.level) : one.way;

/** Every side to time: each level each way, or the booted level as it is for every one (the canary's). */
function sidesOf(canary: boolean, booted: QualityLevel): LevelSide[] {
  const sides: LevelSide[] = [];
  for (const level of QUALITY_ORDER) {
    for (const way of WAYS) sides.push({ level: canary ? booted : level, way, side: { drawn: null, times: [] } });
  }
  return sides;
}

/** One round: every side timed, in the order given, then the other way round the next round. */
async function round(lab: Lab, sides: LevelSide[], canary: boolean, reversed: boolean): Promise<void> {
  const order = reversed ? [...sides].reverse() : sides;
  for (const one of order) {
    const swaps: Record<string, number> = canary ? {} : { sceneShare: shareOf(one) };
    await timeSide(lab, one.level, swaps, one.side);
  }
}

/** The side of `level` drawn `way`. */
const sideAt = (sides: LevelSide[], level: QualityLevel, way: Way): LevelSide =>
  sides.find((one) => one.level === level && one.way === way)!;

/** A side's median frame (ms). */
const msOf = (one: LevelSide): number => medianOf(one.side.times);

/** Each level's frame drawn `way` as times Low's drawn the same way. */
function ratiosAt(sides: LevelSide[], way: Way): Record<QualityLevel, number> {
  const low = msOf(sideAt(sides, 'low', way));
  const ratios = {} as Record<QualityLevel, number>;
  for (const level of QUALITY_ORDER) ratios[level] = msOf(sideAt(sides, level, way)) / low;
  return ratios;
}

/** A level's times, each way, in a line. */
function levelLine(sides: LevelSide[], level: QualityLevel): string {
  const parts = WAYS.map((way) => {
    const one = sideAt(sides, level, way);
    const name = way === 'own' ? `its own share (${ownShare(level)})` : way === 1 ? 'every pixel' : 'half each way';
    return `${msOf(one).toFixed(2)} ms at ${name} (${said(one.side.drawn!)})`;
  });
  return `  ${level}: ${parts.join('; ')}`;
}

/** Ratios in a line, as LEVEL_COST keeps them. */
const ratiosSaid = (ratios: Record<QualityLevel, number>): string =>
  QUALITY_ORDER.map((level) => `${level}: ${ratios[level].toFixed(2)}`).join(', ');

/** The ratios at a share held: each level's dearer of the two shares timed (the jump's estimate errs high). */
function heldRatios(sides: LevelSide[]): Record<QualityLevel, number> {
  const full = ratiosAt(sides, 1);
  const half = ratiosAt(sides, 0.5);
  const ratios = {} as Record<QualityLevel, number>;
  for (const level of QUALITY_ORDER) {
    ratios[level] = Math.max(full[level], half[level]);
  }
  return ratios;
}

/** The problems of a set of ratios: a level read no dearer than the one below it. */
function orderProblems(ratios: Record<QualityLevel, number>, what: string): string[] {
  const problems: string[] = [];
  for (let i = 0; i + 1 < QUALITY_ORDER.length; i++) {
    const above = QUALITY_ORDER[i];
    const below = QUALITY_ORDER[i + 1];
    if (ratios[above] <= ratios[below]) {
      problems.push(`${what}: ${above} read no dearer than ${below} (${ratios[above].toFixed(2)} against `
        + `${ratios[below].toFixed(2)} times Low): Auto's jump needs each level dearer than the one below`);
    }
  }
  return problems;
}

/** Each level timed in turns, its own share and at shares held, as times Low's frame. */
export async function levelCosts(lab: Lab, options: LevelCostOptions): Promise<Report> {
  const booted = qualityLevel();
  await standAt(lab, options);
  const sides = sidesOf(options.canary, booted);
  const drawing = lab.drawing;
  const moment = G.time;
  lab.drawing = true;
  holdAdaptation(true);
  try {
    for (let turn = 0; turn < options.rounds; turn++) await round(lab, sides, options.canary, turn % 2 === 1);
  } finally {
    useQuality(booted);
    await levelDrawn(lab);
    holdAdaptation(false);
    lab.drawing = drawing;
  }
  const canvas = engineCanvas();
  const stand = options.village ? 'the village' : options.biome;
  const lines = [`levelcost --levels: ${stand}, the canvas ${canvas?.width}x${canvas?.height}, `
    + `${options.rounds} rounds of turns, the game's clock held`];
  const problems: string[] = [];
  if (G.time !== moment) problems.push('the game\'s clock moved between the frames timed');
  if (sides.some((one) => !one.side.times.length)) {
    return { text: lines.join('\n'), problems: [...problems, 'untimed: the browser gives the engine no GPU clock'] };
  }
  // (the state measured checked to have happened: a level at every pixel drew another scene than at half of them)
  const drewAlike = sides.filter((one) => one.way === 1)
    .every((one) => said(one.side.drawn!) === said(sideAt(sides, one.level, 0.5).side.drawn!));
  if (options.canary) {
    lines.push(drewAlike ? '  canary: caught (every side drew the same frame)' : '  canary: missed');
    if (!drewAlike) problems.push('the canary, every side the booted level as it is, read as frames of other sizes');
    return { text: lines.join('\n'), problems };
  }
  if (drewAlike) {
    problems.push('every level drew the same scene at every pixel and at half of them: nothing was compared');
  }
  for (const level of QUALITY_ORDER) lines.push(levelLine(sides, level));
  const own = ratiosAt(sides, 'own');
  const held = heldRatios(sides);
  lines.push(`  times Low's frame, each at its own share: ${ratiosSaid(own)} (LEVEL_COST.own: `
    + `${ratiosSaid(LEVEL_COST.own)})`);
  lines.push(`  times Low's frame, a share held at every level (the dearer of all and half): ${ratiosSaid(held)} `
    + `(LEVEL_COST.held: ${ratiosSaid(LEVEL_COST.held)})`);
  problems.push(...orderProblems(own, 'each at its own share'));
  problems.push(...orderProblems(held, 'a share held'));
  return { text: lines.join('\n'), problems };
}
