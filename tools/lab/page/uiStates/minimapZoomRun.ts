// `lab ui`'s `minimapZoomRun` state (`../uiKit.ts` `Steps`): the minimap's zoom in a fight: the zoom the village left
// shown at once ("it will keep its zoom level between locations"), then played as in the village
// (`../minimapZoomRead.ts`).
import {
  keepAcross, keptRead, zoomPictures, zoomRound, ZOOM_DEAD_CANARY, ZOOM_FORGETS_CANARY, ZOOM_SQUARE_CANARY,
  ZOOM_UNFOLLOWED_CANARY,
} from '../minimapZoomRead';
import { ZOOM_JUMPS_CANARY } from '../minimapZoomGlide';
import { caught, type Found, type Steps } from '../uiKit';

/** how far from the arena's middle the hero is placed to read the map follow him (m) */
const ASIDE = 8;
/** the zoom the village is taken to have left (m across) */
const KEPT = 24;

const STATE: Steps = {
  order: 331,
  inRun: true,
  open: () => undefined,
  close: (lab) => keepAcross(lab, Infinity),
  async check(canary, lab): Promise<Found> {
    const kept = await keptRead(lab, canary, 'minimapZoomRun', KEPT);
    const round = await zoomRound(lab, canary, false, 'minimapZoomRun', ASIDE);
    return { lines: [...kept.lines, ...round.lines], problems: [...kept.problems, ...round.problems] };
  },
  pictures: (lab) => zoomPictures(lab, 'minimapZoomRun', ASIDE),
  canary: caught(ZOOM_FORGETS_CANARY, ZOOM_DEAD_CANARY, ZOOM_JUMPS_CANARY, ZOOM_UNFOLLOWED_CANARY, ZOOM_SQUARE_CANARY),
};
export default STATE;
