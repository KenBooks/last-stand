// Build the implicit surface once while the players settle in. Only the
// typed arrays cross to the game. The renderer stays on the main thread.
import { handShape } from '../../../chess/handShape';

const shape = handShape();
self.postMessage(shape, { transfer: Object.values(shape).map(a => a.buffer) });
