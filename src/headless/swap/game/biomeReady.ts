// A battleground readied, for the fight with nothing drawn: the server builds its room's battleground as a run starts
// (`openFight`) and warms nothing, so every battleground is ready. `net/sync.ts` asks only as a guest does, of the
// host's word of a battleground swapped; the server is the host.
import type * as Real from '../../../game/biomeReady';

export const biomeReady: typeof Real.biomeReady = () => true;
export const readyBiome: typeof Real.readyBiome = async () => undefined;
export const afterBiome: typeof Real.afterBiome = (_id, act) => act();
export const readyEveryBiome: typeof Real.readyEveryBiome = async () => undefined;
export const everyBiomeReady: typeof Real.everyBiomeReady = () => true;
