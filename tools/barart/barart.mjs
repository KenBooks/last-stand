// `npm run bar-art`: the bottom bar's sculpted pieces (src/ui/barSculpt.ts, src/ui/sculpt/) rendered here, in about
// a second and with no browser, so a form or the light is tried at once and judged beside a reference picture.
//   npm run bar-art -- [key=value ...]
//     view=lit|clay     the piece as it's lit, or in plain clay to judge its forms alone
//     level=0..1        how full the orb is
//     ref=<picture>     a reference to set ours beside: box=x,y,w,h its piece, centre=x,y and glass=r its orb
//     name=<name>       the pictures' name in tools/barart/out/
//     pieces=a,b,...    the game's own pieces instead (src/ui/barPieces.ts: metalL, trayL, slot, crest...), each as
//                       the game paints it at ratio=<pixels a px of the HUD>, side by side and enlarged
// With a reference, ours is drawn at the reference's size with its orb on the reference's, and a sheet is written:
// the reference over ours, each enlarged, then the two blended.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { pieceSize, sculptPiece } from '../../src/ui/barPieces.ts';
import { EMBLEM, METAL, ORB_FORM, sculptLifeEmblem, sculptOrb } from '../../src/ui/barSculpt.ts';
import { BLOOD, emptySphere, liquidSphere, sphereShine, tubeColumn } from '../../src/ui/sculpt/glass.ts';
import {
  CLAY, CRIMSON, CRIMSON_GROUND, GOLD, IRON, JEWEL, lit, shrunk, SUNK,
} from '../../src/ui/sculpt/light.ts';

const OUT = new URL('./out/', import.meta.url);
/** samples a pixel of the picture, each way */
const FINE = 2;
/** how much a sheet enlarges its pictures */
const ENLARGED = 3;
/** the ground a piece is shown on */
const GROUND = '#121110';

/** The command line's `key=value` words over the defaults. */
function options(words) {
  const given = Object.fromEntries(words.map((word) => word.split('=')));
  const numbers = (text) => text.split(',').map(Number);
  return {
    view: given.view ?? 'lit',
    level: Number(given.level ?? 1),
    ref: given.ref ?? null,
    box: numbers(given.box ?? '15,715,330,205'),
    centre: numbers(given.centre ?? '137.5,812'),
    glass: Number(given.glass ?? 56.5),
    name: given.name ?? 'orb',
    pieces: given.pieces ? given.pieces.split(',') : null,
    ratio: Number(given.ratio ?? 1),
  };
}

/** `pixels` (red, green, blue, alpha) as a canvas `w` by `h`. */
function canvasOf(pixels, w, h) {
  const canvas = createCanvas(w, h);
  const context = canvas.getContext('2d');
  const image = context.createImageData(w, h);
  image.data.set(pixels);
  context.putImageData(image, 0, 0);
  return canvas;
}

/** A layer made at `FINE` samples a pixel, as a canvas at a pixel a pixel. */
function layer(pixels, w, h) {
  return canvasOf(shrunk(pixels, w, h, FINE), Math.floor(w / FINE), Math.floor(h / FINE));
}

/** The bar's liquid drawn from the orb to the picture's right edge. */
function drawTube(context, scale, cx, cy, width) {
  const tall = Math.round(ORB_FORM.bar * 2 * scale);
  const column = canvasOf(tubeColumn(tall, BLOOD), 1, tall);
  const left = Math.round((cx + ORB_FORM.glass * 0.6) * scale);
  context.drawImage(column, left, Math.round((cy - ORB_FORM.bar) * scale), width - left, tall);
}

/** The liquid's surface in an orb `across` wide at (`left`, `top`), `level` full: a thin ellipse of its light as
 *  wide as the glass is at that height. */
function drawSurface(context, left, top, across, level) {
  const radius = across / 2;
  const y = top + across * (1 - level);
  const chord = Math.sqrt(Math.max(0, radius * radius - (y - top - radius) ** 2));
  const [red, green, blue] = BLOOD.sheen;
  const fill = context.createRadialGradient(left + radius, y, 0, left + radius, y, chord);
  fill.addColorStop(0, `rgba(${red + 40}, ${green + 30}, ${blue + 20}, .95)`);
  fill.addColorStop(1, `rgba(${BLOOD.body.join(',')}, .9)`);
  context.save();
  context.beginPath();
  context.arc(left + radius, top + radius, radius - 0.5, 0, Math.PI * 2);
  context.clip();
  context.fillStyle = fill;
  context.beginPath();
  context.ellipse(left + radius, y, chord, Math.max(1.5, chord * 0.09), 0, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

/** The orb's glass drawn: empty, its liquid up to `level`, and what lies on the glass. */
function drawGlass(context, scale, cx, cy, level) {
  const size = Math.round(ORB_FORM.glass * 2 * scale) * FINE;
  const across = size / FINE;
  const left = Math.round(cx * scale - across / 2);
  const top = Math.round(cy * scale - across / 2);
  context.drawImage(layer(emptySphere(size, BLOOD), size, size), left, top);
  context.save();
  context.beginPath();
  context.rect(left, top + across * (1 - level), across, across * level);
  context.clip();
  const emblemLooks = { [EMBLEM.ground]: CRIMSON_GROUND, [EMBLEM.raised]: CRIMSON };
  const emblem = lit(sculptLifeEmblem(size / (ORB_FORM.glass * 2)), emblemLooks, SUNK);
  context.drawImage(layer(liquidSphere(size, BLOOD, emblem), size, size), left, top);
  context.restore();
  if (level > 0 && level < 1) drawSurface(context, left, top, across, level);
  context.drawImage(layer(sphereShine(size, BLOOD), size, size), left, top);
}

/** The bar's reading, as the game says it. */
function drawReading(context, scale, cx, cy) {
  const x = (cx + 140) * scale;
  context.textAlign = 'center';
  context.shadowColor = 'rgba(0,0,0,.8)';
  context.shadowBlur = 3 * scale;
  context.shadowOffsetY = scale;
  context.fillStyle = '#f6efe2';
  context.font = `${18 * scale}px Georgia`;
  context.fillText('2,829 / 2,829', x, (cy + 1) * scale);
  context.fillStyle = '#e4d8c6';
  context.font = `${8.5 * scale}px Georgia`;
  context.fillText('H E A L T H', x, (cy + 15) * scale);
}

/** The orb piece as a picture `w` by `h` px at `scale` px a px of the art, its orb's middle at (`cx`, `cy`) of
 *  the art. */
function renderOrb(w, h, scale, cx, cy, wanted) {
  const canvas = createCanvas(w, h);
  const context = canvas.getContext('2d');
  context.fillStyle = GROUND;
  context.fillRect(0, 0, w, h);
  const clay = wanted.view === 'clay';
  if (!clay) {
    drawTube(context, scale, cx, cy, w);
    drawGlass(context, scale, cx, cy, wanted.level);
  }
  const started = performance.now();
  const k = scale * FINE;
  const relief = sculptOrb(w / scale, h / scale, k, cx, cy, w / scale - cx + 4);
  const sculpted = performance.now();
  const looks = clay
    ? { [METAL.gold]: CLAY, [METAL.iron]: CLAY, [METAL.jewel]: CLAY }
    : { [METAL.gold]: GOLD, [METAL.iron]: IRON, [METAL.jewel]: JEWEL };
  const pixels = lit(relief, looks);
  const lighted = performance.now();
  context.drawImage(layer(pixels, relief.w, relief.h), 0, 0);
  if (!clay) drawReading(context, scale, cx, cy);
  const samples = relief.w * relief.h;
  console.log(`sculpted ${(sculpted - started).toFixed(0)} ms, lit ${(lighted - sculpted).toFixed(0)} ms, `
    + `${samples} samples at ${k.toFixed(2)} a px of the art`);
  return canvas;
}

/** `pictures` one over another, each enlarged with its pixels kept square; with `blend`, the first two blended
 *  under them. */
function sheetOf(pictures, blend) {
  const [first] = pictures;
  const w = first.width * ENLARGED;
  const h = first.height * ENLARGED;
  const sheet = createCanvas(w, h * (pictures.length + (blend ? 1 : 0)));
  const context = sheet.getContext('2d');
  context.imageSmoothingEnabled = false;
  pictures.forEach((picture, row) => context.drawImage(picture, 0, row * h, w, h));
  if (!blend) return sheet;
  context.drawImage(pictures[0], 0, pictures.length * h, w, h);
  context.globalAlpha = 0.5;
  context.drawImage(pictures[1], 0, pictures.length * h, w, h);
  return sheet;
}

/** The reference's piece, cut out of its picture. */
async function referencePiece(wanted) {
  const [x, y, w, h] = wanted.box;
  const picture = await loadImage(wanted.ref);
  const piece = createCanvas(w, h);
  piece.getContext('2d').drawImage(picture, x, y, w, h, 0, 0, w, h);
  return piece;
}

/** The game's pieces `names` at `ratio` pixels a px of the HUD, side by side on the ground, with how long each took. */
function renderPieces(names, ratio) {
  const gap = 8;
  const made = names.map((name) => {
    const started = performance.now();
    const piece = sculptPiece(name, ratio);
    const took = performance.now() - started;
    const box = pieceSize(name);
    console.log(`${name}: ${box.w} by ${box.h} px of the HUD, ${piece.w}x${piece.h} pixels, ${took.toFixed(0)} ms`);
    return piece;
  });
  const wide = made.reduce((sum, piece) => sum + piece.w + gap, gap);
  const tall = Math.max(...made.map((piece) => piece.h)) + gap * 2;
  const canvas = createCanvas(wide, tall);
  const context = canvas.getContext('2d');
  context.fillStyle = GROUND;
  context.fillRect(0, 0, wide, tall);
  let x = gap;
  for (const piece of made) {
    context.drawImage(canvasOf(piece.pixels, piece.w, piece.h), x, gap);
    x += piece.w + gap;
  }
  return canvas;
}

const wanted = options(process.argv.slice(2));
mkdirSync(OUT, { recursive: true });
if (wanted.pieces) {
  const sheet = sheetOf([renderPieces(wanted.pieces, wanted.ratio)], false);
  writeFileSync(new URL(`${wanted.name}.png`, OUT), sheet.toBuffer('image/png'));
  console.log(`tools/barart/out/${wanted.name}.png`);
  process.exit(0);
}
const [, , w, h] = wanted.box;
const scale = wanted.glass / ORB_FORM.glass;
const cx = (wanted.centre[0] - wanted.box[0]) / scale;
const cy = (wanted.centre[1] - wanted.box[1]) / scale;
const ours = renderOrb(w, h, scale, cx, cy, wanted);
writeFileSync(new URL(`${wanted.name}.png`, OUT), ours.toBuffer('image/png'));
console.log(`tools/barart/out/${wanted.name}.png`);
if (wanted.ref) {
  const pair = [await referencePiece(wanted), ours];
  writeFileSync(new URL(`${wanted.name}-sheet.png`, OUT), sheetOf(pair, true).toBuffer('image/png'));
  writeFileSync(new URL(`${wanted.name}-pair.png`, OUT), sheetOf(pair, false).toBuffer('image/png'));
  console.log(`tools/barart/out/${wanted.name}-sheet.png (the reference, ours, the two blended)`);
  console.log(`tools/barart/out/${wanted.name}-pair.png (the reference over ours)`);
}
