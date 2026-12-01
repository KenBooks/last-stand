// `npm run photos -- <command>`: the photos map recipes take (`src/core/photos/`): a Poly Haven ground made into a
// recipe's two files, and a photo's edges checked (README.md).
//   npm run photos -- ground <id> <name> [--resolution 1k] [--into <folder>]
//   npm run photos -- seams <picture>...
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Refusal, texture } from './polyhaven.mjs';
import { describeSeams, seams } from './seams.mjs';
import * as webp from './webp.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const PHOTOS = join(ROOT, 'src', 'core', 'photos');
const OUT = join(HERE, 'out');

const USAGE = `npm run photos -- <command>
  ground <id> <name> [--resolution 1k] [--into <folder>]
      Poly Haven's texture <id> (polyhaven.com/a/<id>, e.g. leaves_forest_ground) made into <name>.webp and
      <name>-height.webp (e.g. forest-leaves) in src/core/photos, or in <folder>
  seams <picture>...
      how stored photos' edges meet, inside their margin`;

/** A file's size, as the photos' table gives it (and Vite's build: a thousand bytes a KB). */
function kilobytes(data) {
  return `${(data.length / 1000).toFixed(0)} KB`;
}

/** Writes one photo and says how big it is and how its edges meet, before and as the game decodes it. */
async function made(label, path, original, data) {
  webp.write(path, data);
  console.log(`  ${label}: ${relative(ROOT, path)}, ${kilobytes(data)}`);
  console.log(`    original: ${describeSeams(seams(original))}`);
  console.log(`    as decoded: ${describeSeams(seams(await webp.decoded(data)))}`);
}

/** Makes Poly Haven texture `id` into `<name>.webp` (its colour) and `<name>-height.webp` (its displacement). */
async function runGround(positionals, values) {
  const [id, name] = positionals;
  if (!id || !name) {
    throw new Refusal(`ground needs a texture's id and the photos' name\n${USAGE}`);
  }
  const into = values.into ? resolve(values.into) : PHOTOS;
  const found = await texture(id, values.resolution, OUT);
  console.log(`${found.name} (${found.authors}; CC0), ${found.metres.toFixed(2)} m a tile`);
  const colour = await webp.colourOf(found.colour);
  const height = await webp.heightOf(found.height);
  await made('colour', join(into, `${name}.webp`), colour, await webp.encoded(colour, webp.COLOUR_QUALITY));
  await made('height', join(into, `${name}-height.webp`), height, await webp.encoded(height, webp.HEIGHT_QUALITY));
  console.log('Its recipe and its row in src/core/photos/AGENTS.md are yours to add; check with npm run lab -- maps.');
}

/** Says how each photo's edges meet as the game decodes it (inside its margin). */
async function runSeams(pictures) {
  if (pictures.length === 0) {
    throw new Refusal(`seams needs a picture\n${USAGE}`);
  }
  for (const picture of pictures) {
    if (!existsSync(picture)) {
      throw new Refusal(`no such picture: ${picture}`);
    }
    const pixels = await webp.decoded(readFileSync(picture));
    console.log(`${basename(picture)}: ${describeSeams(seams(pixels))}`);
  }
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      resolution: { type: 'string', default: '1k' },
      into: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const [command, ...rest] = positionals;
  if (values.help || !command) {
    console.log(USAGE);
    return;
  }
  if (command === 'ground') {
    await runGround(rest, values);
  } else if (command === 'seams') {
    await runSeams(rest);
  } else {
    throw new Refusal(`no command ${command}\n${USAGE}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Refusal ? error.message : error);
  // not process.exit: on Windows it aborts while a fetch's handles close
  process.exitCode = 1;
});
