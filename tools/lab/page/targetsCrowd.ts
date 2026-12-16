// `lab targets --crowd n`: what outlining a held ranger skill's targets costs with a crowd stood round its aim (from
// the owner: "will performance be okay? say if we have 1000 enemies in a scene?"). Each skill is held at the crowd's
// near edge for as many frames as it's left idle before, and each frame is read: the foes the bow's previews tested
// against their paths (those drawn whole met by their meshes, the costly test), the foes outlined, and the time of
// the frame and of the hero's update by the browser's clock. The counts are judged, never the time: on a
// shared PC a frame's time moves by more than the change.
import { Vec3 } from './sceneApi.ts';
import type { Fixture, Frame, Lab, Pictured, Report } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import { G } from '../../../src/state';
import * as outlines from '../../../src/combat/skills/targetOutline';
import * as ranger from '../../../src/combat/skills/ranger';
import { Player } from '../../../src/entities/player';
import { clearWay } from './targets';
import { timeCalls, type Timing } from './timing';

/** What the crowd's run is asked. */
export interface CrowdOptions {
  fixture: Fixture;
  /** how many husks stand round the aim */
  crowd: number;
  /** the previews test every foe, which must be caught */
  canary: boolean;
}

/** A skill held, by its name and its key as a frame holds it. */
interface Held {
  name: string;
  hold: Frame;
  /** whether it's pictured held, its outlines as the player sees them (held by its key: a picture's frames hold
   *  the lab's held keys alone) */
  pictured?: boolean;
}

const HELD: Held[] = [
  { name: 'Nockshot', hold: { m0: true } },
  { name: 'Briarflight', hold: { m2: true } },
  { name: 'Lancewood Shot', hold: { keys: ['1'] } },
  { name: 'Hailfletch', hold: { keys: ['2'] } },
  { name: 'Snarebloom Arrow', hold: { keys: ['3'] } },
  { name: 'Strawman', hold: { keys: ['4'] }, pictured: true },
];

/** how far ahead of him the aim is (m), the crowd's spacing (m), how near him none stands (m), and how far in from the
 *  arena's edge */
const AIM_AHEAD = 12;
const SPACING = 0.9;
const CLEAR_OF_HERO = 7;
const EDGE = 1.5;
/** frames each skill is held before it's read (past a drawn shot's least draw), and read */
const SETTLE = 30;
const READ = 60;
/** the aim's height over the floor: a foe's chest */
const CHEST = 1.1;
/** the most foes the previews may test a frame (Briarflight's five paths of up to 160 steps, each the foes near it) */
const TESTS_MOST = 4000;

/** What a run of frames read, each a mean or median a frame. */
interface Reading {
  /** the median frame's time (ms, the browser's clock) */
  ms: number;
  /** the hero's update and aim (the previews and the outlines in them), ms a frame (the browser's clock, its own
   *  calls: steadier than the frame's, which the shared PC's load moves) */
  hero: number;
  /** the foes the previews tested, and those of them drawn whole (met by their meshes, the costly test) */
  tests: number;
  whole: number;
  /** the foes drawn whole, and outlined, as the run ended */
  rigged: number;
  outlined: number;
}

/** The browser's own clock (ms): the page's stands still within a frame. */
const realNow = (): number => window.__labClock.realNow();

/** How many foes are drawn whole (a rig of their own), not as copies in their kind's crowd. */
const riggedNow = (): number => G.enemies.filter((foe) => foe.alive && foe.hasRig).length;

/** The previews' count of foes tested, where the commit keeps one (main's doesn't). */
const testsSoFar = (): number => ranger.PREVIEW_TESTS?.foes ?? 0;
const wholeSoFar = (): number => ranger.PREVIEW_TESTS?.whole ?? 0;

const median = (values: number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/** The spots of a grid round `aim`, nearest it first, clear of him and inside the arena: `count` of them. */
function crowdSpots(from: Vec3, aim: Vec3, count: number): Vec3[] {
  const spots: Vec3[] = [];
  const reach = G.arena.radius - EDGE;
  for (let x = -reach; x <= reach; x += SPACING) {
    for (let z = -reach; z <= reach; z += SPACING) {
      if (Math.hypot(x, z) > reach || Math.hypot(x - from.x, z - from.z) < CLEAR_OF_HERO) continue;
      spots.push(new Vec3(x, 0, z));
    }
  }
  const off = (spot: Vec3): number => Math.hypot(spot.x - aim.x, spot.z - aim.z);
  return spots.sort((a, b) => off(a) - off(b)).slice(0, count);
}

/** `frames` frames stepped with `frame`, each read as it begins (the time since the last, what was tested in it). */
async function readFrames(lab: Lab, frames: number, frame: () => Frame): Promise<Reading> {
  const times: number[] = [];
  const heroParts: Timing[] = [timeCalls(Player.prototype, 'update'), timeCalls(Player.prototype, 'showAim')];
  let last = realNow();
  const testsBefore = testsSoFar();
  const wholeBefore = wholeSoFar();
  await lab.step(frames, () => {
    const now = realNow();
    times.push(now - last);
    last = now;
    return frame();
  });
  const hero = heroParts.reduce((sum, part) => sum + part.stop().total, 0) / frames;
  return {
    ms: median(times.slice(1)),
    hero,
    tests: (testsSoFar() - testsBefore) / frames,
    whole: (wholeSoFar() - wholeBefore) / frames,
    rigged: riggedNow(),
    outlined: outlines.targetsOutlined().length,
  };
}

/** A reading in a line's words. */
const said = (reading: Reading): string => `${reading.ms.toFixed(1)} ms (hero ${reading.hero.toFixed(2)}), `
  + `${reading.tests.toFixed(0)} foes tested (${reading.whole.toFixed(0)} whole), `
  + `${reading.rigged} drawn whole, ${reading.outlined} outlined`;

/** One skill held at the crowd, read against as many frames idle before it. */
async function holdOne(lab: Lab, test: Held, aim: () => Vec3, report: CrowdReport): Promise<void> {
  const { lines, problems } = report;
  const idle = await readFrames(lab, READ, () => ({ aim: aim() }));
  await lab.step(SETTLE, () => ({ ...test.hold, aim: aim() }));
  const held = await readFrames(lab, READ, () => ({ ...test.hold, aim: aim() }));
  if (test.pictured) report.moments.push(await pictureHeld(lab, test));
  await lab.step(SETTLE * 2, () => ({ aim: aim() }));
  lines.push(`${test.name}: held ${said(held)}; idle ${said(idle)}`);
  if (held.tests > TESTS_MOST) {
    problems.push(`${test.name}: its previews tested ${held.tests.toFixed(0)} foes a frame (most ${TESTS_MOST})`);
  }
}

/** What a crowd's run says: its lines, its problems and its pictures. */
interface CrowdReport {
  lines: string[];
  problems: string[];
  moments: Pictured[];
}

/** The screen as the player sees it with `test`'s key held at the crowd. */
async function pictureHeld(lab: Lab, test: Held): Promise<Pictured> {
  const keys = test.hold.keys ?? [];
  for (const key of keys) lab.keysHeld.add(key);
  try {
    return await lab.screen(`${test.name} held at the crowd`);
  } finally {
    for (const key of keys) lab.keysHeld.delete(key);
  }
}

/** Plants the canary's faults, or takes them out. */
function plantCanary(on: boolean): void {
  if (ranger.PREVIEW_TESTS) ranger.PREVIEW_TESTS.grid = !on;
}

/** Every ranger skill held at a crowd of husks round its aim, read frame by frame. */
export async function measureCrowd(lab: Lab, options: CrowdOptions): Promise<Report> {
  const report: CrowdReport = { lines: [], problems: [], moments: [] };
  const { lines, problems } = report;
  await lab.setup({ ...options.fixture, fresh: true });
  const from = G.player.pos.clone();
  const way = clearWay(from);
  const ahead = from.clone().addScaledVector(way, AIM_AHEAD);
  const crowd: Enemy[] = crowdSpots(from, ahead, options.crowd).map((spot) => lab.spawnFoe('husk', spot));
  lines.push(`${crowd.length} husks stood round the aim ${AIM_AHEAD} m ahead`);
  // (the foe nearest the spot ahead, followed as it walks)
  const off = (foe: Enemy): number => foe.pos.distanceTo(ahead);
  const aimed = crowd.reduce((best, foe) => (off(foe) < off(best) ? foe : best), crowd[0]);
  const aim = (): Vec3 => new Vec3(aimed.pos.x, CHEST, aimed.pos.z);
  plantCanary(options.canary);
  try {
    await lab.step(SETTLE * 2, () => ({ aim: aim() }));
    for (const test of HELD) await holdOne(lab, test, aim, report);
  } finally {
    plantCanary(false);
  }
  return { text: lines.join('\n'), problems, moments: report.moments };
}
