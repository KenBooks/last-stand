// What the library's big pictures keep on the GPU (`lab knownlands`, `lab foeplates`): the chart of the Known Lands
// and the bestiary plate, each its size on the GPU with its mip levels held to a budget, and each let go of as the
// library is left (the engine holds no map of it then) and handed over again as it's next drawn. Both were made as
// the library was built and held for good (some 11.5 MB of the GPU's for a room most of a session never shows).
// Its canary keeps the maps as the library is left (`libraryMapsPlant.kept`): the let go must be found missing.
import { Vec3, type Texture } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import * as renderer from '../../../src/core/renderer';
import { outsideOf } from '../../../src/data/houses';
import { enterRoom, leaveRoom } from '../../../src/game/rooms';
import { groundHeight } from '../../../src/world/ground';
import { drawnWhole } from './gpuTurns';

/** One of the library's pictures: its name, its map, and the most it may take on the GPU with its mips (MB). */
export interface LibraryMap {
  name: string;
  texture: Texture;
  budgetMB: number;
}

/** the canary's plant: the maps kept on the GPU as the library is left */
export const libraryMapsPlant = { kept: false };

/** the frames stepped after the room changes before its maps are read */
const SETTLE = 4;

/** A map's size on the GPU with its mip levels (MB). */
function sizeMB(texture: Texture): number {
  const image = texture.image as { width: number; height: number };
  return (image.width * image.height * 4 * 4) / 3 / 2 ** 20;
}

/** Whether the engine holds a map of `texture` now (true on a commit without the query: nothing to read). */
function held(texture: Texture): boolean {
  const bridge = RUST.bridge as { mapHeld?: (texture: Texture) => boolean } | null;
  return bridge?.mapHeld?.(texture) ?? true;
}

/** `texture`'s let go held off (its `dispose` a no-op on it alone); the function returned puts it back. */
function keptOnLeaving(texture: Texture): () => void {
  const own = Object.getOwnPropertyDescriptor(texture, 'dispose');
  Object.defineProperty(texture, 'dispose', { value: () => undefined, configurable: true, writable: true });
  return () => {
    if (own) Object.defineProperty(texture, 'dispose', own);
    else delete (texture as { dispose?: unknown }).dispose;
  };
}

/** The frame drawn as the game draws it (the lab's frames draw nothing by default), its pipelines made first. */
async function drawn(lab: Lab): Promise<void> {
  const was = lab.drawing;
  lab.drawing = true;
  try {
    await drawnWhole(() => renderer.render());
  } finally {
    lab.drawing = was;
  }
}

/** The library walked into from its door, and the frames after it drawn. */
async function intoLibrary(lab: Lab): Promise<void> {
  const out = outsideOf('library');
  G.player.place(new Vec3(out.x, groundHeight(out.x, out.z), out.z), out.facing + Math.PI);
  await lab.step(SETTLE);
  enterRoom('library');
  await lab.until(() => G.arena.room === 'library', 900, 'the library never opened');
  await lab.step(SETTLE);
  await drawn(lab);
}

/**
 * `maps` read: each one's size against its budget, held by the engine while the library is drawn, let go of once
 * it's left, and held again as the library is walked into and drawn again, the hero stood where they're seen
 * (`inView`: a map is handed over as its mesh is drawn, and from the door the chart is out of the frame).
 */
export async function libraryMapsRead(lab: Lab, maps: LibraryMap[], inView: () => Promise<void>, lines: string[],
  problems: string[]): Promise<void> {
  if (!RUST.bridge || !('mapHeld' in RUST.bridge)) {
    lines.push('the library\'s maps on the GPU: not read on this commit (no query of the engine\'s maps)');
    return;
  }
  for (const map of maps) {
    const size = sizeMB(map.texture);
    lines.push(`${map.name}: ${size.toFixed(1)} MB on the GPU with its mips (its budget ${map.budgetMB} MB)`);
    if (size > map.budgetMB) problems.push(`${map.name}: ${size.toFixed(1)} MB on the GPU, over ${map.budgetMB} MB`);
  }
  await drawn(lab);
  const inside = maps.map((map) => held(map.texture));
  // (the canary's: each map's let go made to do nothing while the library is left, as before the fix)
  const kept = libraryMapsPlant.kept ? maps.map((map) => keptOnLeaving(map.texture)) : [];
  leaveRoom(true);
  await lab.until(() => G.arena.room === null, 600, 'the library was never left');
  await lab.step(SETTLE);
  const outside = maps.map((map) => held(map.texture));
  for (const putBack of kept) putBack();
  await intoLibrary(lab);
  await inView();
  await drawn(lab);
  const again = maps.map((map) => held(map.texture));
  maps.forEach((map, k) => {
    lines.push(`${map.name} held on the GPU: in the library ${inside[k] ? 'yes' : 'no'}, `
      + `once it's left ${outside[k] ? 'yes' : 'no'}, walked into again ${again[k] ? 'yes' : 'no'}`);
    if (!inside[k] || !again[k]) problems.push(`${map.name}: not on the GPU while the library is drawn`);
    if (outside[k]) problems.push(`${map.name}: still on the GPU with the library left`);
  });
}
