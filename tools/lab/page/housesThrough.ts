// The Homestead's living room seen through the wall between its two rooms: the hero stood in it by that wall, the
// camera behind him in the Hall of Records, the wall a ghost, pictured close and with the camera drawn out high over
// the Hall's lower ceiling. What stands in the room past the ghost must be drawn (from Victor's review of #1076: "how
// come here carpet is gone... should be visible during thinning, because character can see", "second room -
// fireplace gone when looking through the wall": the ghost wrote its depth, and blended furniture behind it drawn
// after it was gone), and a ceiling the camera stands over is cut away, never a ghost ("also here a thinning bug":
// the Hall's ceiling a dark ghost over the lower half of the screen).
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { HOUSES, roomAt } from '../../../src/data/houses';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { groundHeight } from '../../../src/world/ground';
import { PIPELINES_ASKED } from '../../../src/engine/pipelinesAside';

/** how far in from the wall between the rooms he stands (m), and the frames the view settles for */
const IN_FROM_WALL = 0.7;
const SETTLE = 30;
/** the wheel's notches out to raise the camera over the Hall's ceiling, a notch's turn, and the frames each takes */
const NOTCHES = 12;
const NOTCH = 120;
const NOTCH_FRAMES = 4;

/** What the look through the wall found. */
export interface Through { lines: string[]; problems: string[] }

/** The wheel turned `notches` out (or in, negative) at the window's middle, then let settle. */
async function wheel(lab: Lab, notches: number): Promise<void> {
  const middle = { x: innerWidth / 2, y: innerHeight / 2 };
  for (let notch = 0; notch < Math.abs(notches); notch++) {
    await lab.wheel(middle, Math.sign(notches) * NOTCH);
    await lab.step(NOTCH_FRAMES);
  }
  await lab.step(SETTLE);
}

/** The ghosts of both rooms now, and a problem for each ceiling the camera stands over that's a ghost. */
function read(view: string, name: string): Through {
  const eye = G.camera.getWorldPosition(new Vec3());
  const ghosts = G.arena.rooms!.home.ghostNow?.() ?? [];
  const line = `home through its front wall in ${view}, ${name}: the eye ${eye.y.toFixed(2)} m up; `
    + `ghosts ${ghosts.join(', ') || 'none'}`;
  const ceilings = ghosts.filter((side) => side.endsWith('ceiling'));
  const problems = ceilings.map((side) => `${line}: the ${side} the camera stands over is a ghost, not cut away`);
  return { lines: [line], problems };
}

/** The living room looked into through its front wall from the Hall of Records, pictured close and drawn out. */
export async function throughTheWall(lab: Lab, moments: Pictured[], view: string): Promise<Through> {
  const askedBefore = PIPELINES_ASKED.length;
  const z = roomAt('home') + HOUSES.home.half[1] - IN_FROM_WALL;
  G.player.walkTo = null;
  G.player.place(new Vec3(0.8, groundHeight(0.8, z), z), Math.PI);
  faceCamera(Math.PI);
  settleCamera(G.player.pos);
  await lab.step(SETTLE);
  const close = read(view, 'close');
  moments.push(await lab.screen(`houses-home-through-wall-${view}`));
  await wheel(lab, NOTCHES);
  const out = read(view, 'drawn out');
  moments.push(await lab.screen(`houses-home-through-wall-out-${view}`));
  await wheel(lab, -NOTCHES);
  // (the other way: in the Hall by the same wall, the camera behind him in the living room)
  const hall = roomAt('records') - HOUSES.records.half[1] + IN_FROM_WALL;
  G.player.place(new Vec3(0.8, groundHeight(0.8, hall), hall), 0);
  faceCamera(0);
  settleCamera(G.player.pos);
  await lab.step(SETTLE);
  const back = read(view, 'from the living room');
  moments.push(await lab.screen(`houses-records-through-wall-${view}`));
  // (back in the living room where he stood, for what the visit does next there)
  G.player.place(new Vec3(0.8, groundHeight(0.8, z), z), Math.PI);
  faceCamera(Math.PI);
  settleCamera(G.player.pos);
  await lab.step(SETTLE);
  // (a ghost lets its depth go as it comes in: no pipeline of it may be first asked for then)
  const asked = PIPELINES_ASKED.slice(askedBefore).map((pipeline) => pipeline.what);
  const made = `home through its front wall in ${view}: pipelines asked ${asked.length}`;
  const lines = [...close.lines, ...out.lines, ...back.lines, made];
  const problems = [...close.problems, ...out.problems, ...back.problems];
  if (asked.length) problems.push(`${made} (${asked.join('; ')})`);
  return { lines, problems };
}
