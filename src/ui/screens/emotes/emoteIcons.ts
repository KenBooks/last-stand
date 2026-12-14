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
  clap: '<circle cx="16" cy="12" r="5"/><path d="M12 18Q15 15 20 17L28 23 34 16 36 12 39 14 38 19 30 28 20 24 21 30 27 44H20L16 34 13 44H6L9 41 12 29 9 21Z"/>'
    + '<path d="M13 18L12 28 26 31 34 23 31 22 25 27 16 25 17 19Z"/>'
    + '<path class="air" d="M28 12L24 9M33 8L32 3M39 8L42 4M43 15L46 14"/>',
  dance: '<circle cx="25" cy="10" r="4.5"/><path d="M20 15L29 14 35 8 37 2 41 4 38 12 31 19 27 26 36 30 32 42 27 41 30 33 23 32 15 44H7L11 40 18 28 19 20 13 21 7 28 4 25 10 16Z"/>'
    + '<path class="air" d="M6 7H14L11 4M38 24Q43 29 40 35"/>',
  sit: '<circle cx="17" cy="10" r="4.8"/><path d="M13 16Q17 14 20 16L26 21 33 19 37 22 35 24 25 26 20 23 20 31 30 25 36 26 40 39 44 42H36L32 31 23 37H12L11 32 14 21 8 32 8 37H2L4 33 8 20Z"/>'
    + '<path class="air" d="M4 42H30"/>',
};

/** Each icon is one sheet picture, painted by the kit with the page's SVG colours. */
export const emoteIcon = (id: EmoteId): string =>
  `<svg class="em-icon" width="96" height="96" viewBox="0 0 48 48" aria-hidden="true">${figures[id]}</svg>`;
