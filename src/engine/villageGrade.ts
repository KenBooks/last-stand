// Daylight and lamplight on the green. Only the world's image is graded, before the HUD and labels.
import { Mat3 } from './api/index.ts';
import type { Grade } from './globals';

const shadows = new Mat3().set(0.92, 0.025, 0, 0, 0.99, 0.01, 0, 0.045, 1.09);
const highlights = new Mat3().set(1.07, 0.015, 0, 0.01, 1, 0, 0, 0.01, 0.89);

/** The existing grade's split tone, stronger outdoors. Photo mode owns the same controls while open. */
export function villageGrade(grade: Grade): Grade {
  if (!grade.look || grade.look.on) return grade;
  return {
    ...grade, vignette: 1.26,
    look: {
      // Contrast pivots around middle grey in display space. Preserve the unlit yard at midnight.
      ...grade.look, on: true, exposure: 1, contrast: 0.986, saturation: 0.77,
      filterLo: shadows, filterHi: highlights, filterMix: 0.85,
    },
  };
}
