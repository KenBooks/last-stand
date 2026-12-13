// Hollis's hand-over of the Marshal's Medallion (from play, Kenneth's: "when ready you get the labels to go to hollis,
// he hands you an artifact (that look very good), and done. Small cutseen as well for that"): his talk's
// `challengeReward` act (ui/screens/talk) starts a scene of a few seconds. The camera cuts to Hollis (a
// staged shot, core/renderer.ts `stageCamera`, as the curios' spots fly to theirs), he holds the medallion out on his
// palms (world/scholarRounds.ts `offer`, the gift the library's: world/houses/library.ts `scholarTalk.gives`), it rises
// off them turning to face the hero, its stones glowing and a warm light on it, the camera closes on it, and the
// artifact's card follows (ui/screens/artifact/artifact.ts) as the reward is taken (game/challengeReward.ts
// `claimChallengeReward`). The card put away, the camera goes back to the hero's view and Hollis to his book. Escape,
// Enter or Space skip to the card; the hero stands still throughout. Away from Hollis (he isn't seated, the hero isn't
// in the library) the reward is taken and the card shown at once.
import { Vec3 } from '../../../engine/api/index.ts';
import { G } from '../../../state';
import { HOUSES } from '../../../data/houses';
import { wasPressed } from '../../../core/input';
import { stageCamera, type Shot } from '../../../core/renderer';
import { flashFree, release, type LightSlot } from '../../../fx/lights';
import { challengeRewardDone, challengeRewardReady, challengesCleared, claimChallengeReward } from '../../../game/challengeReward';
import { scholarTalk } from '../../../world/houses/library';
import { glowMedallion, liftMedallion, raisedMedallion, refreshMedallion } from '../../../world/trophies/medallion';
import { visitedHome } from '../../../game/home';
import { screen } from '../../screenKit';
import { dialog } from '../../dialogs';
import { artifactOpen, openArtifact } from './artifact';

/** the scene's beats (s from its start): the medallion rises off his palms from `rise` over `risen`, the warm light
 *  comes on as the camera closes on it at `close`, and the card comes at `card`; a key skips it only after
 *  `guard` (the key that picked his reply never skips it) */
const BEAT = { rise: 0.8, risen: 1.4, close: 1.4, card: 3.4, guard: 0.3 };
/** The opening portrait from across the desk, then the raised medallion, in metres and degrees. */
const PORTRAIT = { back: 1.85, side: 0.46, up: 0.52, fov: 38 };
const CLOSE = { back: 0.48, side: 0.095, up: 0.27, fov: 31, ease: 1.1 };
/** how far inside the library's walls and under its ceiling a shot's camera is kept (m) */
const INSIDE = 0.45, UNDER = 0.25;
/** Hollis's chest over his root as he sits (m), where the first shot looks while his medallion isn't up yet */
const HIS_CHEST = 1.05;
/** the warm light on the medallion as it rises: its colour, strength, reach (m), and how long it stays (s) */
const GLOW_LIGHT = { color: 0xffedce, intensity: 0.32, distance: 1.35, hold: Infinity, life: 0.8 };

const reduced = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
const now = (): number => performance.now() / 1000;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** the scene while it runs: when it began, its part (the scene or the card after), whether a skip was asked, the
 *  hero's visibility and stillness before it, the warm light and whether the close shot has begun */
let scene: {
  at: number; part: 'scene' | 'card'; skip: boolean; idle: boolean; shown: boolean; light: LightSlot | null; closed: boolean;
} | null = null;
const _him = new Vec3();

/** Whether the hand-over runs (its scene or its card: a harness reads it). */
export const handOverOn = (): boolean => !!scene;

/** Hollis's root as seated in the library now, or null. */
function hollis(): Vec3 | null {
  const root = G.arena.rooms?.library?.folk?.()?.root;
  return root ? root.getWorldPosition(_him) : null;
}

/** `pos` kept inside the library's walls and under its ceiling (in its own frame). */
function inside(pos: Vec3): Vec3 {
  const room = G.arena.rooms?.library;
  const frame = room?.own?.library ?? room?.group;
  if (!frame) return pos;
  const [hx, hz] = HOUSES.library.half;
  const local = frame.worldToLocal(pos.clone());
  local.x = Math.max(-hx + INSIDE, Math.min(hx - INSIDE, local.x));
  local.z = Math.max(-hz + INSIDE, Math.min(hz - INSIDE, local.z));
  local.y = Math.min(HOUSES.library.high - UNDER, local.y);
  return frame.localToWorld(local);
}

/** Look down at his hands from just above eye level. */
function portrait(him: Vec3, toward: Vec3, side: Vec3): Shot {
  const look = him.clone().setY(him.y + HIS_CHEST).addScaledVector(toward, -0.22);
  const pos = look.clone().addScaledVector(toward, -PORTRAIT.back).addScaledVector(side, PORTRAIT.side);
  pos.y += PORTRAIT.up;
  return { pos: inside(pos), look, fov: PORTRAIT.fov };
}

/** Frame the face from the direction of Hollis's palms, regardless of where the hero approached his desk. */
function closeShot(look: Vec3, front: Vec3): Shot {
  const side = new Vec3(-front.z, 0, front.x);
  const pos = look.clone().addScaledVector(front, CLOSE.back).addScaledVector(side, CLOSE.side);
  pos.y += CLOSE.up;
  return { pos: inside(pos), look, fov: CLOSE.fov, ease: CLOSE.ease };
}

/** The hand-over begun (his talk's `challengeReward` act, the talk just closed): the scene where he can be seen giving
 *  it, else the reward taken and its card shown at once. */
export function startHandOver(): void {
  if (scene || !challengeRewardReady()) return;
  const him = G.arena.room === 'library' ? hollis() : null;
  if (!him || !G.player) {
    if (claimChallengeReward()) openArtifact('medallion');
    return;
  }
  const hero = G.player.pos;
  const toward = new Vec3(him.x - hero.x, 0, him.z - hero.z);
  if (toward.lengthSq() < 1e-6) toward.set(0, 0, 1);
  toward.normalize();
  // (the camera to the side of the room's middle, so the walls stand behind the shot, not in it)
  const side = new Vec3(-toward.z, 0, toward.x);
  const frame = G.arena.rooms?.library?.own?.library ?? G.arena.rooms?.library?.group;
  if (frame) {
    const middle = frame.localToWorld(new Vec3());
    if (side.x * (middle.x - hero.x) + side.z * (middle.z - hero.z) < 0) side.multiplyScalar(-1);
  }
  scene = { at: now(), part: 'scene', skip: false, idle: G.player.idle, shown: G.player.obj.visible, light: null, closed: false };
  // The hero and their equipment can stand anywhere between either camera and the gift.
  document.querySelector('.menu-crest')?.classList.add('hidden');
  G.player.show(false);
  G.player.idle = true;
  // (he looks up from his book and holds the medallion out: world/scholarRounds.ts, as for the circlet)
  scholarTalk.gives = 'medallion';
  scholarTalk.talking = true;
  scholarTalk.offer = true;
  liftMedallion(0);
  glowMedallion(0);
  stageCamera(portrait(him, toward, side), true);
}

/** The scene over: the reward taken, its card shown (the camera stays on the medallion while it's up). */
function toCard(): void {
  if (!scene) return;
  scene.part = 'card';
  liftMedallion(1, now() - scene.at);
  glowMedallion(1);
  if (claimChallengeReward()) openArtifact('medallion');
}

/** The card put away: the camera back to the hero's view, Hollis back to his book, the hero let walk. */
function end(): void {
  if (!scene) return;
  stageCamera(null, true);
  document.querySelector('.menu-crest')?.classList.remove('hidden');
  G.player.show(scene.shown);
  scholarTalk.offer = false;
  scholarTalk.talking = false;
  liftMedallion(0);
  glowMedallion(0);
  release(scene.light);
  G.player.idle = scene.idle;
  scene = null;
}

/** Each frame: the medallion on its stand in the records as the reward stands, and the scene stepped while it runs. */
function frame(): void {
  const owner = visitedHome();
  refreshMedallion(owner?.medallion ?? challengeRewardDone(), owner?.charge ?? challengesCleared().length);
  if (!scene) return;
  // (the hero gone from the library, a run or the hall taking the lobby: the reward still taken, the scene ended)
  if (G.arena.room !== 'library' || G.mode !== 'menu') {
    if (scene.part === 'scene') claimChallengeReward();
    end();
    return;
  }
  const t = now() - scene.at;
  G.player.idle = true;
  if (scene.part === 'card') {
    liftMedallion(1, t);
    if (!artifactOpen()) end();
    return;
  }
  const k = clamp01((t - BEAT.rise) / BEAT.risen);
  liftMedallion(k, t);
  glowMedallion(k);
  if (t >= BEAT.close && !scene.closed) {
    const look = new Vec3(), front = new Vec3();
    if (raisedMedallion(look, front)) {
      scene.closed = true;
      stageCamera(closeShot(look, front), reduced());
      // Rake across the raised details. A light inside the disc bleaches its face and his hands.
      const pos = look.clone().addScaledVector(front, 0.32).add(new Vec3(-front.z * 0.32, 0.29, front.x * 0.32));
      scene.light = flashFree({ ...GLOW_LIGHT, pos });
    }
  }
  if (t >= BEAT.card || scene.skip) toCard();
}

screen({ init: () => undefined, frame });
// (a dialog while its scene runs: Escape skips to the card with the other dialogs put away, Enter or Space too)
dialog({
  open: () => scene?.part === 'scene',
  close: () => { if (scene) scene.skip = true; },
  keys: () => {
    if (!scene || now() - scene.at < BEAT.guard) return;
    if (wasPressed('enter') || wasPressed('numpadenter') || wasPressed('space')) scene.skip = true;
  },
});
