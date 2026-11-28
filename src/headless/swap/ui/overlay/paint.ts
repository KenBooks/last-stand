// The overlays' painting, for the fight's server: nothing is painted and no font is loaded, a text measured as taking
// no room. (The page's fetches its font's stylesheet from Google Fonts, held off here only by page.ts having no
// stylesheet to name it: a request no room should be one stub away from making.)
import type * as Real from '../../../../ui/overlay/paint';

export type { Measured, Shadow, TextStyle } from '../../../../ui/overlay/paint';

export const OUTLINE: typeof Real.OUTLINE = [{ x: 0, y: 1, blur: 2, color: '#000' }, { x: 0, y: 0, blur: 6, color: '#000' }];
export const liningLoaded: typeof Real.liningLoaded = () => Promise.resolve();
export const fontOf: typeof Real.fontOf = (style) => `${style.weight ?? 400} ${style.size}px sans-serif`;
export const shadowReach: typeof Real.shadowReach = () => 0;
export const measure: typeof Real.measure = (text) => ({ text, w: 0, h: 0, ascent: 0 });
export const drawText: typeof Real.drawText = () => undefined;
export const vertical: typeof Real.vertical = () => ({ addColorStop: () => undefined }) as CanvasGradient;
export const ringAround: typeof Real.ringAround = () => undefined;
export const roundRect: typeof Real.roundRect = () => undefined;
export const svgImage: typeof Real.svgImage = () => null;
