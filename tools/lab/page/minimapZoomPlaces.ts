// tools/lab ui `minimapZoom`'s pictures of the village's places on the minimap at its default zoom (src/ui/
// minimapZoom.ts `ACROSS`; from the owner: "also make this the default zoom level"), each the hero stood by one the
// owner named as missing or wrong there: the training yard's ground and dummies ("also training dummies missing on
// minimap", "yard is a different texture than other places.. but not on minimap"), the campfire and its logs ("where
// is campfire and logs ?"), the hall's portico, the chronicle's lectern outside the hall ("there is a dot but its
// inside the hall of heroes, but lectern is outside"), and a portal ("portals need to be fancier than just dots").
import { CAMPFIRE, CHRONICLE, portalPlace, YARD_DUMMIES } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import type { Lab, Pictured } from './lab';
import { keepAcross, minimapClip } from './minimapZoomRead';
import { Vec3 } from './sceneApi.ts';

/** The game's zoom's default, where the commit has one (an A/B's other side may have none). */
interface Zoom { ACROSS?: number }
const ZOOM = Object.values(import.meta.glob<Zoom>('../../../src/ui/minimapZoom.ts', { eager: true }))[0];

/** frames for the hero placed to show on the minimap */
const SETTLE = 4;
/** across the minimap where the commit has no default (m) */
const ACROSS_ELSE = 24;

/** A place the hero is stood by for a picture: its name and where (m). */
interface Stand { name: string; x: number; z: number }

/** Where the hero stands for each picture: a step off each place, so his arrow lies beside it. */
function stands(): Stand[] {
  const [dummyX, dummyZ] = YARD_DUMMIES[1];
  const portal = portalPlace('forest');
  const front = { x: Math.sin(portal.facing), z: Math.cos(portal.facing) };
  return [
    { name: 'the yard', x: dummyX, z: dummyZ - 3 },
    { name: 'the campfire', x: CAMPFIRE[0] + 1.9, z: CAMPFIRE[1] - 0.4 },
    { name: 'the portico', x: CHRONICLE.x, z: CHRONICLE.z + 3 },
    { name: 'the Thornwood\'s portal', x: portal.x + front.x * 4, z: portal.z + front.z * 4 },
  ];
}

/** The minimap pictured at its default zoom by each of the village's places it draws its own way. */
export async function placePictures(lab: Lab, tag: string): Promise<Pictured[]> {
  if (!ZOOM) return [];
  const across = ZOOM.ACROSS ?? ACROSS_ELSE;
  await keepAcross(lab, across);
  const pictured: Pictured[] = [];
  for (const stand of stands()) {
    lab.player.walkTo = null;
    lab.player.place(new Vec3(stand.x, groundHeight(stand.x, stand.z), stand.z), 0);
    await lab.step(SETTLE);
    const name = `${tag} ${stand.name.replace(/[^a-z]+/gi, ' ').trim()}`;
    pictured.push(await lab.screen(name, [`${across} m across, by ${stand.name}`], minimapClip()));
  }
  await keepAcross(lab, Infinity);
  return pictured;
}
