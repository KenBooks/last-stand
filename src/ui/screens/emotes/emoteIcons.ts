// Gilt silhouettes for the five radial choices. Keep the gestures legible at phone size.
import type { EmoteId } from '../../../data/emotes';

const standing = '<circle cx="24" cy="10" r="4.6"/>'
  + '<path d="M20 15Q24 14 28 15L30 19 28 28 33 42 35 44H28L24 32 20 44H13L15 42 19.8 28 18 19Z"/>';

const figures: Record<EmoteId, string> = {
  wave: standing
    + '<path d="M20 15Q15 16 14 20L11 30 13 32 16 30 20 21M27 15L34 19 35 10 34 6 36 7 38 3 40 5 39 11 38 22Q37 25 34 24L27 20Z"/>'
    + '<path class="air" d="M31 5Q29 8 30 12M43 5Q46 10 43 15"/>',
  cheer: standing
    + '<path d="M20 15L13 10 10 4 10 1 5 2 6 7 8 8 10 15 19 22M28 15L35 10 38 4 38 1 43 2 42 7 40 8 38 15 29 22"/>'
    + '<path class="air" d="M8 21L4 19M40 21L44 19M16 5L14 2M32 5L34 2"/>',
  clap: '<path d="M3 33 9 27 8 19Q8 15 11 17L14 22 19 11Q21 8 22 12L21 25Q21 31 16 35L12 41ZM45 33 39 27 40 19Q40 15 37 17L34 22 29 11Q27 8 26 12L27 25Q27 31 32 35L36 41Z"/>'
    + '<path d="M1 35 11 43 8 47 0 40ZM47 35 37 43 40 47 48 40Z"/>'
    + '<path class="air" d="M24 6V1M16 8 12 4M32 8 36 4M11 12 6 10M37 12 42 10"/>',
  dance: '<circle cx="25" cy="10" r="4.5"/><path d="M20 15L29 14 35 8 37 2 41 4 38 12 31 19 27 26 36 30 32 42 27 41 30 33 23 32 15 44H7L11 40 18 28 19 20 13 21 7 28 4 25 10 16Z"/>'
    + '<path class="air" d="M6 7H14L11 4M38 24Q43 29 40 35"/>',
  sit: '<circle cx="17" cy="10" r="4.8"/><path d="M13 16Q17 14 20 16L26 21 33 19 37 22 35 24 25 26 20 23 20 31 30 25 36 26 40 39 44 42H36L32 31 23 37H12L11 32 14 21 8 32 8 37H2L4 33 8 20Z"/>'
    + '<path class="air" d="M4 42H30"/>',
};

/** Each icon is one sheet picture, painted by the kit with the page's SVG colours. */
export const emoteIcon = (id: EmoteId): string =>
  `<svg class="em-icon" width="96" height="96" viewBox="0 0 48 48" aria-hidden="true">${figures[id]}</svg>`;
