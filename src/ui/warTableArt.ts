// The selected trial's seal over an engraved view of the battleground.
import type { BiomeId } from '../data/biomes';

const gold = '#f1cf8d';
const fir = 'M0 0 -3 10 -1 9 -5 16 -2 15 -7 22 -1 21 -1 26 1 26 1 21 7 22 2 15 5 16 1 9 3 10Z';
const pines = Array.from({ length: 62 }, (_, n) => {
  const i = n - 7;
  const x = i * 6, y = 77 - 12 * Math.cos(i * 0.24) - (i * 13 % 19);
  return `<path d="${fir}" transform="translate(${x} ${y}) scale(${(100 - y) / 21})"/>`;
}).join('');
const crypt = '<path d="M-40 72 -14 81 0 88 20 76H32V51L37 40 42 51V63H51V36L57 19 63 36V51H71V42L76 32 81 42V72L101 83H180L209 69 229 71 251 53 286 65 320 52V110H-40Z"/>'
  + '<path fill="#f6be72" d="M56 39h2v6h-2zM75 48h2v5h-2zM36 56h2v4h-2z"/>'
  + '<path d="M230 74 226 34 235 74M207 46l23 15 25-30-23 35M223 55 211 29 219 52 200 38ZM237 56 259 44 238 51Z"/>';

const ticks = Array.from({ length: 48 }, (_, i) =>
  `<path transform="rotate(${i * 7.5})" d="M0 -32v${i % 6 ? 2 : 5}"/>`).join('');

/** Three planes with 40 units of scenery past either edge, then the stationary vignette and seal. */
export function fieldCrest(icon: string, biome: BiomeId): string {
  const forest = biome === 'forest';
  const sky = forest ? '#216261' : '#354d72';
  const haze = forest ? '#bec889' : '#a3bbc9';
  const plane = '<svg viewBox="-40 0 360 106" xmlns="http://www.w3.org/2000/svg">';
  return `${plane}
    <defs>
      <linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#10151c"/><stop offset=".48" stop-color="${sky}"/><stop offset="1" stop-color="${haze}"/></linearGradient>
    </defs>
    <rect x="-40" width="360" height="106" fill="url(#dusk)"/>
    <circle cx="205" cy="34" r="14" fill="#fff4cf" opacity=".83"/>
  </svg>${plane}
    <path fill="${haze}" opacity=".63" d="M-40 37 0 63 42 33 75 50 99 27 143 63 165 52 183 37 222 48 253 23 280 51 320 31V106H-40Z"/>
    <path fill="${sky}" d="M-40 62 0 48 36 58 102 41 155 64 192 49 217 58 249 36 280 48 320 36V106H-40Z"/>
    <path fill="none" stroke="${haze}" opacity=".48" d="M-40 51l160 12M54 74l58-6M144 61l176-16M193 69l127-7"/>
  </svg>${plane}
    <g fill="#0a161b">${forest ? pines : crypt}</g>
  </svg><svg viewBox="-80 0 440 106" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="enamel"><stop stop-color="${sky}"/><stop offset="1" stop-color="#0c151d"/></radialGradient>
      <radialGradient id="shade"><stop offset=".45" stop-color="#0e1319" stop-opacity="0"/><stop offset="1" stop-color="#0e1319"/></radialGradient>
    </defs>
    <rect width="280" height="106" fill="url(#shade)" stroke="#0e1319" stroke-width="4"/>
    <g transform="translate(140 53)" stroke="${gold}" stroke-width=".85" fill="none">
      <path d="M-212 0H212M-90 4h180" opacity=".45"/>
      <path d="M-165 0l7-4 7 4-7 4Z M165 0l-7-4-7 4 7 4Z" fill="${gold}" opacity=".8"/>
      <path d="M0-49 49 0 0 49-49 0Z" fill="#101821"/>
      <circle r="39" stroke-width="2" stroke="#866b3f" fill="url(#enamel)"/>
      <circle r="36"/><circle r="26" opacity=".42"/>${ticks}
      <path fill="${gold}" d="M0-49l3 6-3 6-3-6ZM0 49l3-6-3-6-3 6ZM-49 0l6-3 6 3-6 3ZM49 0l-6-3-6 3 6 3Z"/>
    </g>${icon.replace('<svg ', '<svg x="118" y="31" width="44" height="44" ')}
  </svg>`;
}

const sprig = Array.from({ length: 8 }, (_, i) =>
  `<path transform="rotate(${i * 11 - 7})" d="M-22 2Q-33-2-29-9Q-23-6-22 2M-22 2Q-22-8-16-11Q-15-4-22 2"/>`).join('');

/** The wreath waiting for a first record. */
export const LAURELS = `<svg viewBox="-35 -32 70 64" fill="#b59a68">
  <g transform="scale(1 -1)">${sprig}</g><g transform="scale(-1 -1)">${sprig}</g>
  <path fill="${gold}" d="M0-17 3-5 12-9 6-1 16 2 5 4 0 16-5 4-16 2-6-1-12-9-3-5Z"/>
</svg>`;
