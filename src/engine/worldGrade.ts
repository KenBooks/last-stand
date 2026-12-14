// Only the world's image is graded, before the HUD and labels.
import { Mat3 } from './api/index.ts';
import type { PlaceId } from '../data/biomes';
import type { Grade } from './globals';

const shadows = new Mat3().set(0.92, 0.025, 0, 0, 0.99, 0.01, 0, 0.045, 1.09);
const highlights = new Mat3().set(1.07, 0.015, 0, 0.01, 1, 0, 0, 0.01, 0.89);

// Contrast pivots around middle grey in display space. Lift the moonlit floor enough
// to separate dark armour from the cobbles. Retain the colour of combat cues.
const tones = {
  village: { vignette: 1.26, exposure: 1, contrast: 0.986, saturation: 0.77, filterMix: 0.85 },
  crypt: { vignette: 1.10, exposure: 1.22, contrast: 0.945, saturation: 0.83, filterMix: 0.42 },
  forest: { vignette: 1.18, exposure: 1.04, contrast: 0.988, saturation: 0.8, filterMix: 0.78 },
};

/** Photo mode owns the same controls while open. */
export function worldGrade(grade: Grade, place: PlaceId): Grade {
  if (!grade.look || grade.look.on) return grade;
  const { vignette, ...tone } = tones[place];
  return {
    ...grade, vignette,
    look: { ...grade.look, on: true, ...tone, filterLo: shadows, filterHi: highlights },
  };
}
