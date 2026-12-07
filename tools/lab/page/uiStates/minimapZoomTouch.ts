// `lab ui`'s `minimapZoomTouch` state (`../uiKit.ts` `Steps`): the minimap's zoom played in the village on touch, its
// buttons tapped by a finger, clear of the corner's touch buttons (`../minimapZoomRead.ts`).
import { closeVillageHud, openVillageHud } from '../uiVillageHud';
import {
  keepAcross, zoomPictures, zoomRound, ZOOM_DEAD_CANARY, ZOOM_SQUARE_CANARY,
  ZOOM_UNFOLLOWED_CANARY,
} from '../minimapZoomRead';
import { ZOOM_JUMPS_CANARY } from '../minimapZoomGlide';
import { caught, type Steps } from '../uiKit';

/** how far from the village's middle the hero is placed to read the map follow him (m) */
const ASIDE = 6;

const STATE: Steps = {
  order: 227,
  open: (lab) => openVillageHud(lab, true),
  async close(lab) {
    await keepAcross(lab, Infinity);
    closeVillageHud();
  },
  check: (canary, lab) => zoomRound(lab, canary, true, 'minimapZoomTouch', ASIDE),
  pictures: (lab) => zoomPictures(lab, 'minimapZoomTouch', ASIDE),
  canary: caught(ZOOM_DEAD_CANARY, ZOOM_JUMPS_CANARY, ZOOM_UNFOLLOWED_CANARY, ZOOM_SQUARE_CANARY),
};
export default STATE;
