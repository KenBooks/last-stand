// `lab marker`: Hailfletch held over the shoulder, its marker over the area's middle read where the overlay draws
// it (`fx/castMarker.ts`): shown as the skill is held, on the area (over its middle on the screen), bobbing up and
// down while it's held, and gone once it's let go; filmed with `--film` as the player sees it.
import { Vec3 } from './sceneApi.ts';
import type { Fixture, Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { input } from '../../../src/core/input';
import { MARKER, markersShown } from '../../../src/fx/castMarker';
import { areaAt } from '../../../src/combat/skills/arrowRain';

/** What `lab marker` is asked. */
export interface MarkerOptions {
  /** the hero as the set-up makes him */
  fixture: Fixture;
  /** the marker held still, which the bob's reading must catch */
  canary: boolean;
  /** picture the screen every other frame of the hold, for its film */
  film: boolean;
}

/** how long the key is held (s), the frame's length the lab steps, and a picture every this many frames */
const HOLD = 3;
const FRAME = 1 / 60;
const FILM_EVERY = 2;
/** the least it must move up and down on the screen over the hold (css px), and how far from the area's middle on
 *  the screen its arrow's point may stand sideways (css px) */
const BOB_LEAST = 4;
const OFF_MIDDLE = 24;
/** the frames after the key is let go by which it must be gone (the area fades out over 0.4 s) */
const GONE_BY = 40;
/** the way he faces by default (rad): in the crypt, the area on its open floor before the far gate */
const FACING = 200 * Math.PI / 180;

/** One frame's reading of the marker: where its anchor is drawn and how many are shown. */
interface Read {
  y: number;
  x: number;
  count: number;
}

/** The marker as drawn now. */
function readMarker(): Read {
  const labels = markersShown().filter((label) => label.shown);
  const first = labels[0];
  return { x: first?.x ?? NaN, y: first?.y ?? NaN, count: labels.length };
}

/** Where the area's middle is on the screen (css px). */
function areaOnScreen(at: Vec3): { x: number; y: number } {
  const p = at.clone().project(G.camera);
  return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight };
}

/** Hailfletch held over the crosshair, its marker read each frame, then let go. */
export async function measureMarker(lab: Lab, options: MarkerOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  await lab.setup({ view: 'third', facing: FACING, ...options.fixture, fresh: true });
  const def = G.player.cls.skills.find((skill) => skill.impl === 'arrowRain');
  if (!def) throw new Error('lab: marker: the hero has no Hailfletch (--class ranger)');
  await lab.reduceMotion(false);
  MARKER.bobs = !options.canary;
  try {
    await lab.step(2);
    const aim = new Vec3(input.ground.x, 0, input.ground.z);
    const reads: Read[] = [];
    const frames = Math.round(HOLD / FRAME);
    for (let f = 0; f < frames; f++) {
      await lab.step(1, () => ({ keys: ['2'], aim }));
      reads.push(readMarker());
      if (options.film && f % FILM_EVERY === 0) moments.push(await lab.screenNow(`hold-${f}`));
    }
    const held = reads.slice(30).filter((read) => read.count > 0);
    const holdLast = frames - 30;
    if (held.length < holdLast) problems.push(`marker shown in ${held.length} of the hold's last ${holdLast} frames`);
    const many = reads.find((read) => read.count > 1);
    if (many) problems.push(`${many.count} markers shown at once for one cast`);
    const ys = held.map((read) => read.y);
    const bob = ys.length ? Math.max(...ys) - Math.min(...ys) : 0;
    lines.push(`held ${HOLD} s: shown in ${held.length} of ${frames - 30} frames, bobbing ${bob.toFixed(1)} px`);
    if (bob < BOB_LEAST) problems.push(`the marker bobbed ${bob.toFixed(1)} px, under ${BOB_LEAST}`);
    const area = areaAt(G.player, def as Parameters<typeof areaAt>[1], aim.x, aim.z, new Vec3());
    const middle = areaOnScreen(area);
    const last = held[held.length - 1];
    const sideways = last ? Math.abs(last.x - middle.x) : NaN;
    lines.push(`its point ${sideways.toFixed(1)} px sideways of the area's middle on the screen`);
    if (!(sideways <= OFF_MIDDLE)) problems.push(`the marker stands ${sideways.toFixed(1)} px off the area's middle`);
    await lab.step(GONE_BY, () => ({ aim }));
    const after = readMarker();
    if (after.count) problems.push(`the marker still shown ${GONE_BY} frames after the key was let go`);
    else lines.push(`gone within ${GONE_BY} frames of the key let go`);
  } finally {
    MARKER.bobs = true;
    await lab.reduceMotion(true);
  }
  return { text: lines.join('\n'), problems, moments };
}
