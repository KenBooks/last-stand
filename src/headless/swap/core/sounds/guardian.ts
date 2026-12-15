// The guardian sounds (core/sounds/guardian.ts), for the fight with nothing heard: every one asked for is dropped.
import type * as Real from '../../../../core/sounds/guardian';

export const guardianSounds = new Proxy({}, { get: () => () => undefined }) as typeof Real.guardianSounds;
export const GUARDIAN_STEP: typeof Real.GUARDIAN_STEP = { gain: 0, soft: 0, every: 2, old: false };
