// Makes the minimap's sculpted bezel off the main thread (`minimapBezel.ts` asks, `minimapBezelSculpt.ts` makes): the
// page sends the screen's pixels a px of the HUD, and gets its pixels back.
import { bezelPicture } from './minimapBezelSculpt.ts';

self.onmessage = (e: MessageEvent<{ ratio: number }>) => {
  const { ratio } = e.data;
  const piece = bezelPicture(ratio);
  self.postMessage({ ratio, ...piece }, { transfer: [piece.pixels.buffer] });
};
