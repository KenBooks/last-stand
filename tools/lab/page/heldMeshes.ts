// The meshes the engine took slowly while a house's door was held (`lab ui --states roomsHeld`): each frame whose
// new meshes took over `SLOW_MESHES.over` ms together, with its slowest meshes by name, vertices and time. A room
// built in a worker is handed to the engine on the page, and one mesh can't be paced: the tavern's hold had a task
// of 67 to 243 ms in `add_mesh` (#1506), which its pieces' times never showed.
import { slowMeshes, type SlowMeshFrame } from '../../../src/engine/slowMeshes';

/** how many of a slow frame's meshes are named */
const NAMED = 4;

/** The slow frames from now till it's read: a function that says them, a line each. */
export function watchSlowMeshes(): () => string[] {
  const before = new Set(slowMeshes());
  return () => slowMeshes().filter((frame) => !before.has(frame)).map(frameLine);
}

/** A slow frame in a line: its meshes' time together and count, and its slowest named. */
function frameLine(frame: SlowMeshFrame): string {
  const named = frame.meshes.slice(0, NAMED).map(meshWords);
  return `a frame's new meshes ${Math.round(frame.ms)} ms (${frame.count}): ${named.join('; ')}`;
}

/** A mesh taken, in words: its name, its vertices, its time and what made it. */
function meshWords(mesh: SlowMeshFrame['meshes'][number]): string {
  return `${mesh.name || '(unnamed)'} ${mesh.vertices} vertices ${mesh.ms} ms (${mesh.why})`;
}
