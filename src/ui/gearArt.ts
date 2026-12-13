// Two transparent sheets for the inventory, tooltips and drag ghost. The original
// SVG is still a fallback for new bases, a failed load or an unsupported format.
import items from './itemAtlas.webp?url';
import heroes from './gearPortraits.webp?url';
import { SCHOOLS } from '../data/schools';
import type { Item, School } from '../types';

const bases = [
  'Sword', 'Axe', 'Mace', 'Greatsword', 'Greataxe', 'Maul',
  'Shield', 'Buckler', 'Helm', 'Greathelm', 'Cuirass', 'Hauberk',
  'Gauntlets', 'Hunting Bow', 'Recurve Bow', 'Longbow', 'Scout Cap', 'Trailcoat',
  'Staff', 'Scepter', 'Wand', 'Rod', 'Spire', 'Orb',
  'Tome', 'Focus', 'Codex', 'Lantern', 'Trail Charm', 'Bowguards',
  'Hood', 'Circlet', 'Cowl', 'Crown', 'Mask', 'Gloves',
  'Robes', 'Vestments', 'Mantle', 'Raiment', 'Garb', 'Wraps',
  'Grips', 'Handguards', 'Amulet', 'Pendant', 'Talisman', 'Choker',
  'Ring', 'Band', 'Signet', 'Loop',
];
// The staff, sceptre and open codex extend past a regular 144px cell.
// Cut at the transparent gutters, then fit the whole item proportionally.
const gutters: Record<number, number[]> = {
  3: [0, 159, 303, 437, 585, 729, 864],
  4: [0, 151, 273, 451, 572, 719, 864],
};
const offsets = new Map(bases.map((base, i) => [base, i]));
const portraits = ['mage', 'warrior', 'ranger'];
const sheets = new Map<string, HTMLImageElement>();
const cutouts = new Map<string, HTMLCanvasElement>();

export function gearTag(item: Item): string {
  const i = offsets.get(item.base);
  return i === undefined ? '' : ' data-art="' + i + '"'
    + (item.school ? ' data-school="' + item.school + '"' : '');
}

// The school crystals were painted violet. Preserve their highlights and the
// metal around them. This runs once per shape and school, never per item.
function crystal(c: CanvasRenderingContext2D, side: number, school: School) {
  const image = c.getImageData(0, 0, side, side);
  const pixels = image.data;
  const rgb = SCHOOLS[school].color;
  const channels = [rgb >> 16, (rgb >> 8) & 255, rgb & 255];
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    const violet = Math.min(b - g, r - g);
    if (violet <= 4) continue;
    const mix = Math.min(1, (violet - 4) / 25);
    for (let j = 0; j < 3; j++) {
      const lit = g + (Math.max(r, b) - g) * channels[j] / 255;
      pixels[i + j] += (lit - pixels[i + j]) * mix;
    }
  }
  c.putImageData(image, 0, 0);
}

export function gearArt(svg: SVGSVGElement, wait: (loading: Promise<void>) => void) {
  const portrait = svg.classList.contains('doll');
  if (!portrait && !svg.dataset.art) return;
  const i = portrait ? portraits.indexOf(svg.dataset.class ?? '') : Number(svg.dataset.art);
  if (i < 0 || !Number.isInteger(i) || (!portrait && i >= bases.length)) return;
  const school = svg.dataset.school as School | undefined;
  const key = (portrait ? 'portrait-' : 'item-') + i + (school ?? '');
  const ready = cutouts.get(key);
  if (ready) return { key, image: ready };
  const url = portrait ? heroes : items;
  let sheet = sheets.get(url);
  if (!sheet) {
    sheet = new Image();
    sheets.set(url, sheet);
    sheet.src = url;
    wait(sheet.decode().catch(() => {}));
  }
  if (!sheet.complete) return { key, image: null };
  if (!sheet.naturalWidth) return;
  const tile = document.createElement('canvas');
  const w = tile.width = portrait ? 384 : 144;
  const h = tile.height = portrait ? 576 : 144;
  const c = tile.getContext('2d', { willReadFrequently: true });
  if (!c) return;
  if (portrait) {
    // The mantle extends a little beyond the warrior's third.
    const cuts = [0, 360, 785, 1152];
    const width = cuts[i + 1] - cuts[i];
    c.drawImage(sheet, cuts[i], 0, width, h, (w - width) / 2, 0, width, h);
    const fade = c.createLinearGradient(0, h * 0.45, 0, h);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'transparent');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = fade;
    c.fillRect(0, 0, w, h);
  } else {
    const row = Math.floor(i / 6), col = i % 6;
    const x = gutters[row]?.[col] ?? col * w;
    const width = (gutters[row]?.[col + 1] ?? (col + 1) * w) - x;
    const fit = (w - 4) / Math.max(width, h);
    c.drawImage(sheet, x + 0.5, row * h + 0.5, width - 1, h - 1,
      (w - width * fit) / 2, (h - h * fit) / 2, width * fit, h * fit);
    if (school && SCHOOLS[school]) crystal(c, w, school);
  }
  cutouts.set(key, tile);
  return { key, image: tile };
}
