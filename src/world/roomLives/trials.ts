// What the Stone Chamber does as it runs, made a room on the page from its island as laid (world/houses/trials.ts,
// which may not load it: it reads the hero, the renderer's zoom and light, the particles and the stone's sounds):
// `liveIsland` in world/trials/islandLive.ts.
import type { Laid, Room } from '../rooms';
import type { IslandLaid } from '../houses/trials';
import { liveIsland } from '../trials/islandLive';

/** The chamber made a room from its island as laid. */
export const life = (made: Laid<IslandLaid>): Room => liveIsland(made);
