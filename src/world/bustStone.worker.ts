// The Marble Bust's stone parts made off the page (#1506, bustAhead.ts): the worker's name is the head (its
// face, hair and crop: `specOfKey`) and the detail it's built at, as a head worker's is. It sculpts the head, builds
// the bust once and sends its stone parts, their veins painted: on the page, painted as the Homestead's door was held,
// they were a piece of 113 ms (`lab ui --states roomsHeld --cold --profile`).
import { setHeroDetail } from '../entities/models/detail';
import { specOfKey } from '../entities/models/head';
import { bustKey, bustStones } from './decor/bust';
import { packStones, type BustStonesMade } from './bustStonesPacked';

const [head, detail] = self.name.split('@');
setHeroDetail(Number(detail));
const spec = specOfKey(head);
const { packed, buffers } = packStones(bustStones(spec));
const made: BustStonesMade = { key: bustKey(spec, Number(detail)), stones: packed };
self.postMessage(made, { transfer: buffers });
self.close();
