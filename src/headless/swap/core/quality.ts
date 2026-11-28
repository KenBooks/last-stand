// The quality settings, for the fight with nothing drawn: no shadows to set, and the level the fight reads the
// server's (`posingLevel`: its foes posed every step, as a host sees them).
import type * as Real from '../../../core/quality';
import { posingLevel } from '../../posing';

export const applyShadowDetail: typeof Real.applyShadowDetail = () => undefined;
export const qualityLevel: typeof Real.qualityLevel = posingLevel;
