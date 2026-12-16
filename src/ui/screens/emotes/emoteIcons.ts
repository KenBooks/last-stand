// Gilt silhouettes for the wheel and seated chess reactions. Keep the gestures legible at phone size.
import type { EmoteId } from '../../../data/emotes';

const standing = '<circle cx="24" cy="10" r="4.6"/>'
  + '<path d="M20 15Q24 14 28 15L30 19 28 28 33 42 35 44H28L24 32 20 44H13L15 42 19.8 28 18 19Z"/>';

const face = '<path fill-rule="evenodd" d="M24 9a15 15 0 1 0 0 30 15 15 0 0 0 0-30M16 22a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0M27.6 22a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0';

const figures: Record<EmoteId, string> = {
  wave: standing
    + '<path d="M20 15Q15 16 14 20L11 30 13 32 16 30 20 21M27 15L34 19 35 10 34 6 36 7 38 3 40 5 39 11 38 22Q37 25 34 24L27 20Z"/>'
    + '<path class="air" d="M31 5Q29 8 30 12M43 5Q46 10 43 15"/>',
  cheer: standing
    + '<path d="M20 15L13 10 10 4 10 1 5 2 6 7 8 8 10 15 19 22M28 15L35 10 38 4 38 1 43 2 42 7 40 8 38 15 29 22"/>'
    + '<path class="air" d="M8 21L4 19M40 21L44 19M16 5L14 2M32 5L34 2"/>',
  // Two staggered hands in profile and three short impact lines above the fingertips.
  clap: '<path opacity=".72" d="M14 23L18 11Q20 7 22 10L21 15 28 5Q31 2 32 6L28 13 35 6Q39 4 39 8L31 19 40 12Q44 10 44 14L35 26 44 23Q47 24 45 27L34 39 22 44 15 36Z"/>'
    + '<path stroke="#55391d" stroke-width="1.6" stroke-linejoin="round" d="M2 34L9 28 10 18Q11 15 14 17L15 24 24 12Q27 9 28 13L21 24 31 13Q34 11 35 15L24 27 35 18Q39 16 39 20L27 31 36 26Q40 24 40 28L29 37Q25 40 19 40L14 46Z"/>'
    + '<path class="air" d="M7 13L3 10M12 9L10 4M17 7L18 2M41 7L44 4"/>',
  // A raised brow, pursed lips and the index finger across the chin.
  think: '<circle cx="24" cy="21" r="19"/>'
    + '<g fill="#382412"><circle cx="16" cy="18" r="2.5"/><circle cx="30" cy="19" r="2.5"/>'
    + '<path d="M10 14Q14 5 22 11L21 13Q16 10 10 14M26 11Q31 15 37 13Q34 19 26 14ZM17 27Q23 21 31 27L30 29Q24 26 17 27"/></g>'
    + '<path stroke="#382412" stroke-width="2" stroke-linejoin="round" d="M15 44Q11 42 11 38L8 30Q7 26 11 27L16 33 32 29Q38 28 36 33L25 37 31 37Q34 38 31 41L24 46H17Z"/>',
  nod: face + 'M16 27Q24 32 32 27Q24 40 16 27Z"/>'
    + '<path d="M15 8L24 0 33 8 24 5ZM15 40L24 48 33 40 24 43Z"/>',
  shake: face + 'M16 31Q24 22 32 31Q24 29 16 31Z"/>'
    + '<path d="M8 15L0 24 8 33 5 24ZM40 15L48 24 40 33 43 24Z"/>',
  dance: '<circle cx="25" cy="10" r="4.5"/><path d="M20 15L29 14 35 8 37 2 41 4 38 12 31 19 27 26 36 30 32 42 27 41 30 33 23 32 15 44H7L11 40 18 28 19 20 13 21 7 28 4 25 10 16Z"/>'
    + '<path class="air" d="M6 7H14L11 4M38 24Q43 29 40 35"/>',
  sit: '<circle cx="17" cy="10" r="4.8"/><path d="M13 16Q17 14 20 16L26 21 33 19 37 22 35 24 25 26 20 23 20 31 30 25 36 26 40 39 44 42H36L32 31 23 37H12L11 32 14 21 8 32 8 37H2L4 33 8 20Z"/>'
    + '<path class="air" d="M4 42H30"/>',
};

/** Each icon is one sheet picture, painted by the kit with the page's SVG colours. */
export const emoteIcon = (id: EmoteId): string =>
  `<svg class="em-icon" width="96" height="96" viewBox="0 0 48 48" aria-hidden="true">${figures[id]}</svg>`;
