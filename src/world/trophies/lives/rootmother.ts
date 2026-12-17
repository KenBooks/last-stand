// The Rootmother's trophy as it runs, on the page (#1506): her heart, laid by its builder
// (world/trophies/rootmother.ts, which a worker may run), beating.
import type { Node } from '../../../engine/api/index.ts';
import type { TrophyLife } from '../../trophyKit';
import { heartBeat } from '../rootmother';

/** The Rootmother's trophy `trophy` alive: her heart beating. */
export const live = (trophy: Node): TrophyLife => heartBeat(trophy);
