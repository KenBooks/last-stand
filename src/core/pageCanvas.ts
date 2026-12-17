// The page's canvases for every picture the game draws (`core/canvasMaker.ts`): loaded first of all by main.ts, so
// nothing is drawn before it. A worker never loads it, and draws on an `OffscreenCanvas` instead.
import { makeCanvasesWith } from './canvasMaker';

makeCanvasesWith((width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
});
