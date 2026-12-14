// The Trial won (Kenneth: "The Trials victory scene ... do it"): as the last guardian of the Deep falls, a scene where
// the fight's ending used to just stop: the camera draws wide over the fallen Guardian, comes low before the hero as
// the Deep goes quiet, then moves closer as the stone grants the skill the Trial earns (a crystal and motes
// swelling over his raised hand in the skill's colour, its name said: `trialReward.ts`'s `REWARD.last`), and draws away.
// About 13 s, E held skips it (the one Hold to skip label, `sceneSkip.ts`), captions in the village tour's lettering
// (`sceneCaptions.ts`), the camera by the Trials' one follower (`sceneCamera.ts`), the Deep's music playing on under
// it, its sounds air and weight (`core/sounds/trialScenes.ts`), nothing flashing. Then the way back begins by itself
// (`trialFight.ts`'s `comeBack`) and the skill's card is shown once he stands before the stone (`screens/skillEarned`);
// the Deep's way out reads Ascend from the win on. With less motion its shots are still. The scene is each win's, not
// once for the player. Framed round the hero, so wherever he stood as it fell it reads the same; the camera is kept
// inside the Deep's ring. `lab trialscenes` reads it frame by frame.
import { Vec3, Mesh, UnlitMaterial, Color } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { G } from '../state';
import { DEEP } from '../data/houses/trialsDeep';
import { STONE } from '../data/houses/trials';
import { HOUSE_OBJECTS } from '../data/houses';
import { heldLook } from './shotsHeld';
import { SceneCamera } from './sceneCamera';
import { skipHeld, skipShown } from './sceneSkip';
import { hideCaptions, showCaptions, type Caption } from './sceneCaptions';
import { showUi } from './trialRise';
import { darkenFrame } from '../core/renderer';
import { TRIAL_REWARDS } from '../data/trialRewards';
import { REWARD } from './trialReward';
import { coldGlow, haloPicture } from '../world/trials/stairWake';
import { trialSceneSounds } from '../core/sounds/trialScenes';
import { burst, col, particles } from '../fx/particles';
import { flash, release, type LightSlot } from '../fx/lights';
import type { PoseName, PoseNow } from '../entities/scenePose';

/** how long it plays (s) and how long the views take to glide back (s) */
export const VICTORY = { for: 13.4, back: 1.6, ring: 0.5 };

/** a point in the scene's frame: along (m, from the hero toward the stone), across (m), up (m) */
type Local = readonly [along: number, side: number, up: number];
interface VictoryShot { at: number; from: Local; to: Local; look: Local; lookTo?: Local; fov: number; what: string }

/** The four shots (each a slow drift). */
export const SHOTS: readonly VictoryShot[] = [
  { at: 0, from: [-4.6, 3.8, 4.2], to: [-5.0, 3.4, 4.5], look: [3.5, 0, 1.2], fov: 48, what: 'wide and high: the Guardian fallen before the stone, the hero small' },
  { at: 3.4, from: [3.4, -1.7, 1.05], to: [3.1, -1.5, 1.25], look: [0, 0, 1.45], fov: 40, what: 'low before him: the Deep goes quiet, his head rising' },
  { at: 6.8, from: [2.2, 1.4, 1.37], to: [1.55, 1.46, 1.58], look: [0.22, -0.12, 1.4], lookTo: [0.12, -0.04, 1.43], fov: 37, what: 'the gift gathers above his palm and he draws it to his heart' },
  { at: 10.4, from: [-3.4, -3.2, 3.6], to: [-4.2, -3.8, 4.2], look: [0.6, 0, 1.6], fov: 48, what: 'drawing away: the hero in the Deep\'s hush' },
];
/** the shots with less motion asked for: three, still */
export const STILL_SHOTS = [0, 1, 2] as const;

/** The captions: the skill's own line is made as the scene begins (`captions`). */
const FIXED: readonly [number, number, string][] = [[0.5, 3.2, 'The Guardian falls still.'], [3.8, 6.6, 'The Deep goes quiet.'], [10.8, 13.0, 'The way up is open.']];
/** The line said while the skill is granted, from when to when (s) */
const GRANT: readonly [number, number] = [7.2, 10.4];

/** the poses (from when, which, eased in over how long) */
const POSES: readonly (readonly [number, PoseName, number])[] = [
  [0, 'recover', 0.8], [5.5, 'receive', 2.24], [8.62, 'claim', 1.14], [10.94, 'stand', 1.55],
];

/** a scene under way */
interface Playing {
  began: number; still: boolean; cam: SceneCamera; held: number | null; done: Set<string>; lights: LightSlot[];
  facing: number; turn: number; gem: Mesh; orbit: Mesh; glow: UnlitMaterial;
  origin: Vec3; along: Vec3; across: Vec3; captions: Caption[]; ring: Mesh; ringMaterial: UnlitMaterial; finished: () => void;
  staged: { pos: Vec3; look: Vec3; fov: number }; look: Vec3; color: number;
}
let playing: Playing | null = null;

/** Whether it plays now. */
export const victoryPlaying = (): boolean => playing !== null;
/** How far into it (s), or null. */
export const victoryAt = (): number | null => (playing ? playing.held ?? G.time - playing.began : null);
/** The shot showing now, or null. */
export const victoryShot = (): number | null => playing?.cam.showing ?? null;
/** The caption lines of the scene playing (a harness). */
export const victoryCaptions = (): readonly Caption[] => playing?.captions ?? [];

const lessMotion = (): boolean => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t: number, a: number, b: number): number => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** What the skill's line says: the skill earned, or the Trial won again. */
function grantLine(): string {
  const r = REWARD.last;
  if (r && 'earned' in r) return `The stone grants you ${r.earned.def.name}.`;
  return 'The stone knows you, and lets you pass.';
}

const _joint = new Vec3(), _knuckles = new Vec3();
const _a = new Vec3(), _b = new Vec3(), _ring = new Vec3();
/** A point of the scene's frame in the world, kept inside the Deep's ring (so a camera never stands in its wall). */
function at(p: Playing, [along, side, up]: Local, into: Vec3, camera = false): Vec3 {
  into.copy(p.origin).addScaledVector(p.along, along).addScaledVector(p.across, side).setY(p.origin.y + up);
  if (camera) {
    const dx = into.x, dz = into.z, far = Math.hypot(dx, dz), most = DEEP.reach;
    if (far > most) { into.x *= most / far; into.z *= most / far; }
  }
  return into;
}

/** The scene begun over the hero, `finished` called as it ends or is skipped (the way back follows). */
export function playVictory(finished: () => void): void {
  if (playing) return;
  const hero = G.player;
  const toStone = new Vec3(STONE.x - hero.pos.x, 0, STONE.z - hero.pos.z);
  const along = toStone.length() > 2 ? toStone.normalize() : new Vec3(Math.sin(hero.facing), 0, Math.cos(hero.facing));
  const across = new Vec3(along.z, 0, -along.x);
  const facing = hero.facing, angle = Math.atan2(along.x, along.z) - facing;
  const turn = Math.atan2(Math.sin(angle), Math.cos(angle));
  const skill = TRIAL_REWARDS[hero.cls.id];
  const color = skill === 'crimsonFlight' ? 0xff2445 : skill === 'colossusForm' ? 0xff881b
    : skill === 'hollowStar' ? 0xb169ff : new Color(hero.cls.accent).getHex();
  const ringMaterial = coldGlow(haloPicture(), color);
  const ring = new Mesh(shapes.plane(0.79, 0.79), ringMaterial);
  const glow = coldGlow(undefined, color);
  const gem = new Mesh(shapes.octahedron(0.063).scale(0.8, 1.72, 0.8), glow);
  const orbit = new Mesh(shapes.torus(0.142, 0.003, 5, 44), glow);
  ring.add(gem, orbit);
  ring.userData.noBake = ring.userData.noMerge = true;
  ring.visible = false;
  G.scene.add(ring);
  const captions: Caption[] = [...FIXED.map(([a, b, text]) => ({ at: a, until: b, text })), { at: GRANT[0], until: GRANT[1], text: grantLine() }];
  playing = {
    began: G.time, still: lessMotion(), cam: new SceneCamera(), held: null, done: new Set(), lights: [], captions, ring, ringMaterial, finished, color,
    facing, turn, gem, orbit, glow, origin: hero.pos.clone(), along, across, staged: { pos: new Vec3(), look: new Vec3(), fov: 48 }, look: new Vec3(),
  };
  hero.seize(VICTORY.for + 1);
  hero.inScene = true;
  hero.scenePose = { from: 'recover', to: 'recover', weight: 0, mix: 0 };
  playing.cam.begin();
  showUi(false);
  skipShown(true);
  // (the way out reads Ascend from here: the trial is won)
  const out = HOUSE_OBJECTS.find((o) => o.id === 'trialsDeepOut');
  if (out) (out as { verb: string }).verb = 'Ascend';
}

/** The clock held at `t` (a harness). */
export function holdVictory(t: number | null): void { if (playing) playing.held = t; }

function shotAt(t: number, still: boolean): number {
  const order = still ? [...STILL_SHOTS] : SHOTS.map((_s, k) => k);
  let k = order[0];
  for (const o of order) if (SHOTS[o].at <= t) k = o;
  return k;
}
function shotEnd(k: number, still: boolean): number {
  const order: number[] = still ? [...STILL_SHOTS] : SHOTS.map((_s, i) => i);
  const next = order[order.indexOf(k) + 1];
  return next === undefined ? VICTORY.for : SHOTS[next].at;
}

/** Each frame while it plays (from `updateTrial`). */
export function updateVictory(dt: number): void {
  const p = playing;
  if (!p) return;
  if (p.held === null && skipHeld()) { finish(p); return; }
  const t = p.held ?? G.time - p.began;
  if (t >= VICTORY.for && p.held === null) { finish(p); return; }
  const k = shotAt(t, p.still), s = SHOTS[k], end = shotEnd(k, p.still), u = p.still ? 0.5 : ease(t, s.at, end);
  at(p, s.from, _a, true); at(p, s.to, _b, true);
  p.staged.pos.copy(_a).lerp(_b, u);
  at(p, s.look, _a); at(p, s.lookTo ?? s.look, _b);
  p.staged.look.copy(_a).lerp(_b, u);
  heldLook(p.staged.pos, p.staged.look);
  p.staged.fov = s.fov;
  if (p.held !== null) p.cam.put(k, p.staged.pos, p.staged.look, p.staged.fov);
  else p.cam.follow(k, p.staged.pos, p.staged.look, p.staged.fov, dt);
  // Settle toward the stone during the wide shot. The palm is read from the
  // last posed frame, including each hero's actual wrist and finger lengths.
  const hero = G.player;
  hero.facing = p.facing + p.turn * ease(t, 0.25, 3.15);
  const close = ease(t, 8.62, 9.51);
  const show = ease(t, 6.63, 7.98) * (1 - close);
  const hand = hero.model.hands?.R;
  if (hand && hand.f.length && t > 5.2) {
    hand.vis.getWorldPosition(_ring);
    _knuckles.set(0, 0, 0);
    for (const finger of hand.f) _knuckles.add(finger.j[0].getWorldPosition(_joint));
    _ring.lerp(_knuckles.divideScalar(hand.f.length), 0.88);
    _ring.y += (0.21 + (p.still ? 0 : 0.018 * Math.sin(t * 4))) * (1 - close);
  } else at(p, [0.56, -0.3, 1.55], _ring);
  at(p, [3, 0, 0.25 + 1.4 * ease(t, 3.5, 5.6)], p.look);
  p.look.lerp(_ring, ease(t, 5.5, 7) * (1 - ease(t, 9.32, 10.78)));
  let i = 0;
  while (i + 1 < POSES.length && POSES[i + 1][0] <= t) i++;
  const [from0, to, over] = POSES[i], from = i > 0 ? POSES[i - 1][1] : to, m = Math.max(0, Math.min(1, (t - from0) / over));
  const pose: PoseNow = { from, to, mix: m * m * (3 - 2 * m), weight: Math.min(ease(t, 0, 0.8), 1 - ease(t, VICTORY.for - 1.2, VICTORY.for)), look: p.look, dt };
  G.player.scenePose = pose;
  // The halo faces the lens while the crystal and its narrow orbit turn independently.
  p.ring.visible = show > 0.001;
  p.ringMaterial.opacity = 0.62 * show;
  p.glow.opacity = 0.84 * show;
  if (p.ring.visible) {
    const eye = G.camera?.position;
    p.ring.position.copy(_ring);
    if (eye) p.ring.lookAt(eye);
    const spin = p.still ? 0 : t;
    p.gem.rotation.set(0.16, spin * 2.3, -0.16);
    p.orbit.rotation.set(1.24, 0.24, spin * 1.7, 'ZXY');
    p.ring.scale.set(show, show, show);
    p.ring.updateMatrix();
    if (!p.still) spiral(p, t, dt, show);
  }
  moments(p, t);
  showCaptions(p.captions, t);
}

/** Fine sparks converge on the gift, leaving the face clear. */
function spiral(p: Playing, t: number, dt: number, show: number): void {
  const n = Math.min(4, Math.floor(32 * dt * show + Math.random()));
  for (let i = 0; i < n; i++) {
    const a = t * 6 + Math.random() * Math.PI, r = 0.28 + Math.random() * 0.19;
    const x = Math.cos(a) * r, y = (Math.random() - 0.65) * 0.68, z = Math.sin(a) * r;
    particles.glow.spawn({
      x: _ring.x + x, y: _ring.y + y, z: _ring.z + z,
      vx: -2.5 * x, vy: -2.5 * y, vz: -2.5 * z, life: 0.4, size: 0.013, sizeEnd: 0.032,
      color: col(p.color, 1.3), colorEnd: col(0xffe7b0, 2), gravity: 0, drag: 0,
    });
  }
}

/** One-off moments: the Deep's fill, the ring's light, the swell's sound, the grant's burst. */
function moments(p: Playing, t: number): void {
  const once = (name: string, from: number, act: () => void): void => {
    if (t >= from && !p.done.has(name)) { p.done.add(name); act(); }
  };
  once('fill', 0, () => {
    p.lights.push(flash({ color: 0xa9c4e8, intensity: 4.5, distance: 12, life: 1, hold: VICTORY.for,
      follow: () => _fill.copy(p.staged.pos).lerp(p.staged.look, 0.5).setY(p.staged.pos.y + 1.4) }));
  });
  once('swell', 3.6, () => trialSceneSounds.victory());
  once('ringLight', GRANT[0] - 0.4, () => {
    p.lights.push(flash({ color: p.color, intensity: 0.42, distance: 2, life: 0.52, hold: 2.45,
      follow: () => _ring }));
  });
  once('grant', 9.26, () => {
    if (p.still) return;
    burst(_ring, { count: 36, color: p.color, intensity: 2.3, speed: 1.16, up: 0.56, life: 0.68, size: 0.042, gravity: -0.3 });
  });
}
const _fill = new Vec3();

function putAway(p: Playing): void {
  G.scene.remove(p.ring);
  for (const mesh of [p.gem, p.orbit, p.ring]) mesh.geometry.dispose();
  p.glow.dispose();
  p.ringMaterial.map?.dispose();
  p.ringMaterial.dispose();
}

/** The scene's end, played out or skipped: the ring and lights put away, the hero let go, the views glide back. */
function finish(p: Playing): void {
  playing = null;
  putAway(p);
  for (const l of p.lights) release(l);
  G.player.scenePose = null;
  G.player.seizedUntil = -1;
  G.player.inScene = false;
  hideCaptions();
  p.cam.end(0.2);
  darkenFrame(0);
  showUi(true);
  const way = HOUSE_OBJECTS.find((o) => o.id === 'trialsDeepOut');
  if (way) (way as { verb: string }).verb = 'Leave the trial';
  p.finished();
}

/** The scene let go as the trial ends under it (called off, a run begun): nothing of it done. */
export function endVictory(): void {
  const p = playing;
  if (!p) return;
  playing = null;
  putAway(p);
  for (const l of p.lights) release(l);
  G.player.scenePose = null;
  G.player.seizedUntil = -1;
  G.player.inScene = false;
  hideCaptions();
  p.cam.end(0.2);
  showUi(true);
  const way = HOUSE_OBJECTS.find((o) => o.id === 'trialsDeepOut');
  if (way) (way as { verb: string }).verb = 'Leave the trial';
}
