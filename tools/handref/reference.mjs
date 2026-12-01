// The hand reference: MakeHuman's base hand (CC0) closed into a fist by its own rig and weights (`fist.mjs`), written
// as a hand file for `studio.mjs` or pictured on a sheet beside the game's hands. Never shipped.
//   node tools/handref/reference.mjs --makehuman <folder> --json tools/handref/out/reference-fist.json
//   node tools/handref/reference.mjs --makehuman <folder> [--ours hand.json]... [--open] [--size 300]
//     [--out sheet.png] [--angle finger1-2.R=60]... [--twist -40]
//   node tools/handref/reference.mjs --makehuman <folder> --fit-thumb
// <folder> is MakeHuman's data (3dobjs/base.obj, rigs/default.mhskel, rigs/default_weights.mhw), as sdf-harness
// fetches it into its `out/untrusted/makehuman`.
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { THUMB_TWIST, fitThumb, ours, reference } from './fist.mjs';
import { vertex } from './makehuman.mjs';
import { sheet } from './sheet.mjs';

const OPTIONS = {
  makehuman: { type: 'string' },
  ours: { type: 'string', multiple: true, default: [] },
  size: { type: 'string', default: '300' },
  open: { type: 'boolean', default: false },
  out: { type: 'string', default: 'tools/handref/out/sheet.png' },
  angle: { type: 'string', multiple: true, default: [] },
  twist: { type: 'string', default: String(THUMB_TWIST) },
  'fit-thumb': { type: 'boolean', default: false },
  json: { type: 'string' },
};

/** `value` rounded to `places` decimals, halves to even (as numpy's `round` does, which the first reference used). */
export function rounded(value, places = 6) {
  const scaled = value * 10 ** places;
  const floor = Math.floor(scaled);
  const rest = scaled - floor;
  const whole = rest > 0.5 || (rest === 0.5 && floor % 2 !== 0) ? floor + 1 : floor;
  return whole / 10 ** places;
}

/**
 * A hand as `ourHand.ts` writes one: the vertices the triangles use (in their order in the mesh), the triangles
 * renumbered onto them, and the joints that set its frame.
 * @param {import('./fist.mjs').Model} model
 */
export function handFile(model) {
  const used = [...new Set(model.tris.flat())].sort((a, b) => a - b);
  const renumbered = new Map(used.map((index, at) => [index, at]));
  const joints = Object.entries(model.joints ?? {}).map(([name, place]) => [name, place.map((n) => rounded(n))]);
  return {
    positions: used.flatMap((index) => vertex(model.positions, index).map((n) => rounded(n))),
    index: model.tris.flat().map((index) => renumbered.get(index)),
    joints: Object.fromEntries(joints),
  };
}

/** `--angle bone=degrees` pairs as angles by bone. */
function anglesOf(pairs) {
  return Object.fromEntries(pairs.map((pair) => pair.split('=')).map(([bone, value]) => [bone, Number(value)]));
}

/** The thumb's search printed as the first version printed it. */
function printFit({ angles, miss }) {
  const listed = Object.entries(angles).map(([name, value]) => `'${name}': ${value}`);
  console.log(`thumb: {${listed.join(', ')}}, missed by ${(miss * 1000).toFixed(1)} mm`);
}

/** Writes `bytes` to `path`, making its folder, and names it. */
function written(path, bytes) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
  console.log(path);
}

/** The command line with a negative number after an option joined to it (`--twist -60` as `--twist=-60`), which
 *  `parseArgs` would otherwise refuse as a value that looks like an option. */
export function negativesJoined(args) {
  const joined = [];
  for (const arg of args) {
    const last = joined.at(-1);
    const takesValue = last?.startsWith('--') && !last.includes('=') && OPTIONS[last.slice(2)]?.type === 'string';
    if (takesValue && /^-\d/.test(arg)) joined[joined.length - 1] = `${last}=${arg}`;
    else joined.push(arg);
  }
  return joined;
}

function main() {
  const { values } = parseArgs({ args: negativesJoined(process.argv.slice(2)), options: OPTIONS });
  if (!values.makehuman) {
    throw new Error("--makehuman <MakeHuman's folder: 3dobjs/base.obj, rigs/default.*> is needed");
  }
  if (values['fit-thumb']) {
    printFit(fitThumb(values.makehuman));
    return;
  }
  const angles = anglesOf(values.angle);
  const rows = [['reference', reference(values.makehuman, !values.open, angles, Number(values.twist))]];
  if (values.json) {
    written(values.json, JSON.stringify(handFile(rows[0][1])));
    return;
  }
  for (const path of values.ours) rows.push([basename(path, extname(path)), ours(path)]);
  written(values.out, sheet(rows, Number(values.size)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
