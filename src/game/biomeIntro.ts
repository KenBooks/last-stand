// First solo visit to each battleground. The first wave waits while the camera has the stage.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { BIOMES, type BiomeId } from '../data/biomes';
import { input, isDown } from '../core/input';
import { settleCamera, showOverlays, stageCamera, type Shot } from '../core/renderer';
import { showHud } from '../ui/hud';
import { reducedMotion } from '../ui/kit/motion';
import { isCoop } from '../net/role';
import { clamp, smooth } from '../util';
import { introCard } from '../ui/biomeIntroSheet';
import { introSeen, seeIntro, forgetIntros } from './biomeIntroSeen';

export const INTRO = { for: 9.2, skipHold: 0.9 } as const;

// One cubic Bézier per track. Turn the lens independently of the dolly so it never swings
// through a nearby target. Heading zero looks in from the first gate, positive towards +side.
type Curve = [number, number, number, number];
interface Path { radial: Curve; side: Curve; height: Curve; heading: Curve; pitch: Curve; fov: Curve }
const paths: Record<BiomeId, Path> = {
  crypt: {
    radial: [20, 23, 17, 12.5], side: [8, 2, -7, -3], height: [1.3, 1.7, 2.8, 6.2],
    heading: [-130, -72, 18, 14], pitch: [3, 5, -4, -22], fov: [52, 52, 48, 43],
  },
  forest: {
    radial: [20, 18, 17, 14], side: [4, 3, -2, -2], height: [0.7, 1.2, 7, 9.5],
    heading: [-24, -8, 8, 8], pitch: [9, 12, -6, -23], fov: [56, 55, 49, 44],
  },
};

function shotAt(biome: BiomeId, time: number, gate: Vec3, still: boolean): Shot {
  const path = paths[biome];
  // A single composed view throughout reduced motion, including the old shot boundaries.
  const u = still ? 0.93 : smooth(clamp(time / INTRO.for, 0, 1)), v = 1 - u;
  const at = ([a, b, c, d]: Curve) => v ** 3 * a + 3 * v * v * u * b + 3 * v * u * u * c + u ** 3 * d;
  const angle = Math.atan2(gate.z, gate.x), x = Math.cos(angle), z = Math.sin(angle);
  const r = at(path.radial), side = at(path.side);
  const pos = new Vec3(x * r - z * side, at(path.height), z * r + x * side);
  const yaw = angle - at(path.heading) * Math.PI / 180;
  const look = new Vec3(-Math.cos(yaw), Math.tan(at(path.pitch) * Math.PI / 180), -Math.sin(yaw));
  return { pos, look: look.multiplyScalar(10).add(pos), fov: at(path.fov), glide: 14, leave: 1.05 };
}

interface Scene {
  announce: () => void;
  biome: BiomeId;
  t: number;
  held: number;
  still: boolean;
  finger: number | null;
  events: AbortController;
  card: ReturnType<typeof introCard>;
}
let now: Scene | null = null;
export const introPlaying = (): boolean => now !== null;
export const introTime = (): number => now?.t ?? -1;
export const introPanels = () => now?.card;

// Automated runs normally bypass the intro. The scene lab opts in and can suppress a skip.
export const INTRO_LAB = { on: false, deaf: false };
let replay: string | null = null;

/** Called only behind the developer build and host checks, before the first hall opens. */
export function previewIntro(): BiomeId | null {
  replay = new URLSearchParams(location.search).get('intro');
  if (replay === 'reset') forgetIntros();
  if (replay === 'thornwood') replay = 'forest';
  return replay === 'crypt' || replay === 'forest' ? replay : null;
}

/** The fresh press belongs to the scene, never to a skill or the stick underneath. */
function listen(scene: Scene): void {
  const options = { capture: true, signal: scene.events.signal };
  window.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch' || G.menuOpen) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    scene.finger ??= event.pointerId;
  }, options);
  const release = (event: PointerEvent) => {
    if (scene.finger === event.pointerId) scene.finger = null;
  };
  window.addEventListener('pointerup', release, options);
  window.addEventListener('pointercancel', release, options);
  window.addEventListener('blur', () => { scene.finger = null; scene.held = 0; }, options);
}

/** Take the wave announcement only for a solo first visit or an explicit replay. */
export function beginIntro(announce: () => void): boolean {
  const biome = G.arena.biome;
  if (now || isCoop() || (navigator.webdriver && !INTRO_LAB.on && !replay)) return false;
  if (replay !== 'replay' && replay !== biome && introSeen(biome)) return false;
  seeIntro(biome);
  const card = introCard(`The ${BIOMES[biome].title}`);
  now = { biome, announce, t: 0, held: 0, still: reducedMotion(), finger: null, events: new AbortController(), card };
  listen(now);
  G.player.seize(INTRO.for + 1);
  G.player.show(false);
  showHud(false);
  showOverlays(false);
  stageCamera(shotAt(biome, 0, G.arena.portals[0].pos, now.still), true);
  return true;
}

/** Pause and guide must remain visible while simulation time is stopped. */
export function pauseIntro(paused: boolean): void {
  if (!now) return;
  now.held = 0;
  now.finger = null;
  now.card.show(!paused);
}

export function endIntro(leaving = false): void {
  if (!now) return;
  const scene = now;
  now = null;
  scene.events.abort();
  scene.card.close();
  G.player.seizedUntil = -1;
  G.player.show(!G.player.away);
  showHud(G.mode === 'run');
  showOverlays(true);
  settleCamera(G.player.pos);
  stageCamera(null, leaving || scene.still);
  if (!leaving) scene.announce();
}

export function updateBiomeIntro(dt: number): void {
  const scene = now;
  if (!scene) return;
  if (G.mode !== 'run' || G.run?.phase !== 'countdown') { endIntro(true); return; }
  scene.t += dt;
  const held = !INTRO_LAB.deaf && (isDown('e') || scene.finger !== null);
  scene.held = held ? scene.held + dt : 0;
  if (scene.held >= INTRO.skipHold || scene.t >= INTRO.for) { endIntro(); return; }
  const t = scene.t;
  const title = smooth(clamp((t - 0.5) / 1.1, 0, 1)) * smooth(clamp((5.4 - t) / 1.4, 0, 1));
  scene.card.frame(title, smooth(clamp(t / 0.55, 0, 1)), scene.held / INTRO.skipHold, input.touchMode);
  if (!scene.still) stageCamera(shotAt(scene.biome, t, G.arena.portals[0].pos, false));
}
