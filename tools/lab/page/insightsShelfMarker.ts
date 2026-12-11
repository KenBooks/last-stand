// `lab insights`: the scroll shelf's first-visit marker ("Scrolls of Foes: study here") over the shelf alone. Over the
// shoulder, facing the shelf, it stands in the window; turned away, it's gone. It was held at the screen's edge as
// the tutorial's markers are, and looking elsewhere stood pinned there over whatever lay under it (from play, the
// owner: "make this hidden while looking elsewhere"). Its canary holds it at the edge again
// (`studyPlant.markerClamps`).
import type { Lab, Pictured } from './lab';
import { faceCamera, viewMode } from '../../../src/core/renderer';
import { shelfMarkerShown } from '../../../src/game/study';
import { villageObject } from '../../../src/game/village';
import { shelf } from '../../../src/world/scrollShelf';
import { study } from '../../../src/world/studyBooks';
import { intoView } from './insightsEyes';
import { stand } from './insightsWalk';

/** how far back from the shelf's stand he stands to look at it and away (m, along the way from the shelf to it) */
const BACK_FROM_SHELF = 1.5;

/** Where he stands to look at the shelf and away (behind its stand, the way from the shelf), and his facing
 *  toward it: read off where the shelf stands, as a fixed yaw faced the room's middle and left it off screen. */
function standAndFacing(): { x: number; z: number; toward: number } {
  const object = villageObject('studyShelf')!;
  const shelfAt = study.group!.localToWorld(shelf.at.clone());
  const [standX, standZ] = object.stand;
  const toward = Math.atan2(shelfAt.x - standX, shelfAt.z - standZ);
  const x = standX - Math.sin(toward) * BACK_FROM_SHELF;
  const z = standZ - Math.cos(toward) * BACK_FROM_SHELF;
  return { x, z, toward };
}

/** Whether the shelf's marker stands in the window now: shown, its anchor inside the window. */
function markerInWindow(): boolean {
  const label = shelfMarkerShown();
  if (!label?.shown) return false;
  const inWidth = label.x >= 0 && label.x <= window.innerWidth;
  const inHeight = label.y >= 0 && label.y <= window.innerHeight;
  return inWidth && inHeight;
}

/** The hero stood back from the shelf, turned `turn` from facing it, and whether its marker stands in the window. */
async function markerSeenFacing(lab: Lab, turn: number): Promise<boolean> {
  const { x, z, toward } = standAndFacing();
  await stand(lab, x, z, toward + turn);
  // (the close views keep the camera's own yaw as he's stood: turned with him, as the player looks where he faces)
  faceCamera(toward + turn);
  await lab.step(10);
  return markerInWindow();
}

/** The shelf's marker read over the shoulder facing the shelf and facing away, the view put back after. */
export async function shelfMarkerFollows(lab: Lab, lines: string[], problems: string[]): Promise<Pictured[]> {
  const view = viewMode();
  await intoView(lab, 'third');
  try {
    const toward = await markerSeenFacing(lab, 0);
    const towardSeen = await lab.screen('insights-shelf-marker-toward', ['over the shoulder, facing the shelf']);
    // (a quarter round, the shelf off the screen's side, where the old marker stood pinned at its edge; and right
    // round, the shelf behind the camera)
    const aside = await markerSeenFacing(lab, Math.PI / 2);
    const asideSeen = await lab.screen('insights-shelf-marker-aside', ['over the shoulder, turned a quarter round from '
      + 'the shelf: no marker']);
    const away = await markerSeenFacing(lab, Math.PI);
    lines.push(`the shelf's marker over the shoulder: facing the shelf ${toward ? 'in the window' : 'not seen'}, `
      + `a quarter round ${aside ? 'in the window' : 'not seen'}, facing away ${away ? 'in the window' : 'not seen'}`);
    if (!toward) problems.push("over the shoulder facing the scroll shelf, its marker isn't in the window");
    if (aside) problems.push("over the shoulder turned a quarter round from the scroll shelf, its marker still shows");
    if (away) problems.push("over the shoulder facing away from the scroll shelf, its marker still shows");
    return [towardSeen, asideSeen];
  } finally {
    await intoView(lab, view);
  }
}
