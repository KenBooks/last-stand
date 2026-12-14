// The Marshal's Medallion. The conversation ends on acceptance. The hero and the scholar resume
// only once the reward card is put away. No other copy of the artifact is visible in the library.
import { Vec3 } from '../../../engine/api/index.ts';
import { G } from '../../../state';
import { wasPressed } from '../../../core/input';
import { stageCamera } from '../../../core/renderer';
import { ledgerScore } from '../../../core/ledgerScore';
import { flashFree, release, type LightSlot } from '../../../fx/lights';
import { CHALLENGE_REWARD } from '../../../data/quests/challenges';
import { challengeRewardDone, challengeRewardReady, challengesCleared, claimChallengeReward } from '../../../game/challengeReward';
import { hollisVault, scholarTalk } from '../../../world/houses/library';
import { ease } from '../../../world/hollisVault';
import { glowMedallion, liftMedallion, raisedMedallion, refreshMedallion } from '../../../world/trophies/medallion';
import { visitedHome } from '../../../game/home';
import { screen } from '../../screenKit';
import { dialog } from '../../dialogs';
import { artifactOpen, openArtifact } from './artifact';

export const FILM_SECONDS = 26;
const GUARD = 0.35;

/** The score and the shared mesh follow the same first clear, then clockwise round the rim. */
export const lightsAt = (t: number, count: number) => Math.min(count, Math.max(0, 1 + Math.floor((t - 14) / 0.42)));
const lines: [number, string][] = [
  [0, 'Forty winters, and no one’s ever asked to borrow this book.'],
  [3.9, 'A good place for a vault, wouldn’t you say?'],
  [7.6, 'There you are. The Marshal’s Medallion.'],
  [11.3, 'Watch the rim. It remembers your victories.'],
  [14.6, 'Each new challenge won at the War Table lights one stone.'],
  [18.7, `Each stone gives all your heroes ${CHALLENGE_REWARD.energyPerClear}% more maximum energy.`],
  [23, 'Take it. You’ve earned that light.'],
];
const now = () => performance.now() / 1000;
const caption = () => document.getElementById('hollis-scene')!;
let scene: {
  time: () => number; freeze: () => void; restore: () => void; score: ReturnType<typeof ledgerScore>;
  card: boolean; skip: boolean; idle: boolean; shown: boolean; light: LightSlot | null;
  reduced: boolean; line: number; count: number; crest: Element | null;
} | null = null;

export const handOverOn = (): boolean => !!scene;

/** The first three cuts are composed in the desk's frame. For the last two the hands set the mark. */
function picture(t: number, still: boolean): void {
  const at = hollisVault!.point;
  const wide = Math.max(1, 0.96 / G.camera.aspect);
  function shot(pos: Vec3, look: Vec3, fov: number) {
    stageCamera({ pos, look, fov: Math.min(85, fov * wide) }, true);
  }
  const move = (from: number, duration: number) => still ? 0.5 : ease(t, from, duration);
  if (t < 2.3) {
    shot(at(0.28 - move(0, 2.3) * 0.1, 1.44, 1.28), at(0, 1.24, 0), 31);
  } else if (t < 7.4) {
    const k = move(2.3, 5.1);
    shot(at(-0.13 + k * 0.24, 1.56 - k * 0.11, 0.78), at(0, 0.86, 0.57), 40);
  } else if (t < 11.4) {
    const k = move(8.8, 2.6);
    shot(at(0.45 - k * 0.19, 1.39, 1.12 + k * 0.26), at(0, 0.96 + k * 0.15, 0.49 - k * 0.18), 37);
  } else {
    const look = new Vec3(), front = new Vec3();
    if (!raisedMedallion(look, front)) return;
    const k = still ? Number(t >= 13) : ease(t, 11.4, 2.5);
    const leave = still ? Number(t >= 22.7) : ease(t, 21.6, 2.4);
    const side = new Vec3(-front.z, 0, front.x);
    const pos = look.clone().addScaledVector(front, 0.94 - 0.51 * k + 0.62 * leave)
      .addScaledVector(side, 0.27 - 0.17 * k - 0.58 * leave);
    pos.y += 0.24 + 0.14 * (1 - k) + 0.08 * leave;
    look.y -= 0.023 * k * (1 - leave);
    look.addScaledVector(front, -0.24 * leave);
    shot(pos, look, 33 - 1.5 * k + 3 * leave);
  }
}

export function startHandOver(): void {
  if (scene || !challengeRewardReady()) return;
  const scholar = G.arena.room === 'library' && G.arena.rooms?.library?.folk?.();
  if (!scholar || !hollisVault || !G.player) {
    if (claimChallengeReward()) openArtifact('medallion');
    return;
  }
  const start = now(), time = () => stopped ?? now() - start;
  let stopped: number | undefined;
  const crest = document.querySelector('.menu-crest:not(.hidden)');
  scene = {
    time, restore: hollisVault.begin(scholar, time), freeze: () => { stopped = time(); }, score: ledgerScore(),
    card: false, skip: false, idle: G.player.idle, shown: G.player.obj.visible,
    light: flashFree({ color: 0xffe3b8, intensity: 0.35, distance: 1.65, hold: Infinity,
      pos: hollisVault.point(-0.32, 1.51, 0.86) }),
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    line: -1, count: challengesCleared().length, crest,
  };
  crest?.classList.add('hidden');
  G.player.show(false);
  G.player.idle = true;
  scholarTalk.talking = true;
  caption().classList.remove('hidden');
  frame();
}

function finishFilm(): void {
  caption().classList.add('hidden');
  scene?.score.stop();
}

function end(): void {
  if (!scene) return;
  if (!scene.card) finishFilm();
  scene.restore();
  stageCamera(null, true);
  scene.crest?.classList.remove('hidden');
  G.player.show(scene.shown);
  scholarTalk.talking = false;
  liftMedallion(0);
  glowMedallion(0);
  release(scene.light);
  G.player.idle = scene.idle;
  scene = null;
}

function frame(): void {
  if (!scene) {
    const owner = visitedHome();
    refreshMedallion(owner?.medallion ?? challengeRewardDone(), owner?.charge ?? challengesCleared().length);
    return;
  }
  if (G.arena.room !== 'library' || G.mode !== 'menu') {
    if (!scene.card) claimChallengeReward();
    end();
    return;
  }
  G.player.idle = true;
  if (scene.card) {
    if (!artifactOpen()) end();
    return;
  }
  const t = scene.time();
  if (t >= FILM_SECONDS || scene.skip) {
    finishFilm();
    scene.freeze();
    scene.card = true;
    refreshMedallion(true, scene.count);
    if (claimChallengeReward()) openArtifact('medallion');
    else end();
    return;
  }
  let line = 0;
  while (line + 1 < lines.length && lines[line + 1][0] <= t) line++;
  if (line !== scene.line) {
    scene.line = line;
    caption().querySelector('[aria-live]')!.textContent = lines[line][1];
    scholarTalk.lines++;
  }
  const lit = lightsAt(t, scene.count);
  refreshMedallion(false, lit);
  const rise = Math.min(1, Math.max(0, (t - 11.1) / 1.8));
  liftMedallion(rise, scene.reduced ? 0 : t);
  glowMedallion(rise + 2 * ease(t, 13.6, 1.2));
  scene.score.play(t, lit);
  picture(t, scene.reduced);
}

function skip(): void {
  if (scene && scene.time() >= GUARD) scene.skip = true;
}
screen({
  init() { caption().querySelector('button')!.addEventListener('click', skip); },
  frame,
});
dialog({
  open: () => !!scene && !scene.card,
  close: skip,
  keys: () => {
    if (wasPressed('enter') || wasPressed('numpadenter') || wasPressed('space')) skip();
  },
});
