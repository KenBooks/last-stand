// The deepstone sounds (core/sounds/deepstone.ts), for the fight with nothing heard: every one asked for is dropped.
import type * as Real from '../../../../core/sounds/deepstone';

export const deepstoneSounds = new Proxy({}, { get: () => () => undefined }) as typeof Real.deepstoneSounds;
export const hushDeepstone: typeof Real.hushDeepstone = () => undefined;
export const deepstoneSounding: typeof Real.deepstoneSounding = () => 0;
