// Face harness: renders a hero's head in a studio (no biome, a grey backdrop, a soft key light from the front, the
// camera square to the face) and compares it with a reference picture, feature by feature. Node, the lab's Chrome
// and npm packages alone: the pictures are the engine's (shoot.mjs), the measures run in a page of their own
// (session.mjs, analysis/: MediaPipe's landmarks, the comparison, the 3D rebuild, every sheet).
//
//   npm run facelab -- --setup                         once: the face models (tools/facelab/models, setup.mjs)
//   npm run facelab -- --ref path/to/reference.jpg     render and compare (--class warrior, --tag name, --helm)
//   ... --turn path/to/head_                           and a turnaround's head views: head_front.png, head_34.png,
//                                                      head_side.png (cropped from one sheet, so at one scale)
//   ... --points path/to/points.json                   and landmarks placed by hand on the reference (annotate),
//                                                      against the model's own (landmarks.ts)
//   ... --no-render                                    the measures again on the tag's pictures, nothing rendered
//   ... --canary                                       the harness checked on itself (canary.ts): ours against ours
//                                                      reads near zero, and a jaw widened a known amount reads so
//   With --turn the reference is also rebuilt in 3D (analysis/recon, kept in head_recon/ beside the views until they
//   change) and our head compared with it everywhere on its surface (analysis/dense); `node tools/facelab/fit.mjs
//   <out dir>` then fits the face's shape to it (see the README).
//
//   npm run facelab -- annotate grid <picture> x0 y0 x1 y1 [out.png]    a zoomed crop with a grid in its pixels
//   npm run facelab -- annotate show <picture> <points.json> <view> [out.png]    hand-placed points drawn back
//   npm run facelab -- recon <dir> front=<p> 34=<p> side=<p>[:x0,y0,x1,y1] [--points=<json>] [--free-scale]
//   npm run facelab -- dense <out dir> nearest <class>  the real face nearest ours as the fitter's target
//   npm run facelab -- sidemap <class> <out dir>        the side of the head's curvature
//
// Output goes to tools/facelab/out/<tag>/: ours.png, the passes the comparison reads, the zoomed sheets and report.txt.
import { lowerPriority } from '../lab/node/priority.mjs';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { setup } from './setup.mjs';
import { MODELS, startSession } from './session.mjs';
import { shoot } from './shoot.mjs';

// (below normal, as the lab runs, before Vite and the browser start: each inherits it)
lowerPriority();
const HERE = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
/** an option's value, or `fallback` when it isn't given */
const option = (name, fallback) => {
  const at = argv.indexOf(`--${name}`);
  return at < 0 ? fallback : argv[at + 1] ?? true;
};
/** whether a flag is given */
const flag = (name) => argv.includes(`--${name}`);
/** an absolute path, forward slashes (what the analysis page is given) */
const absolute = (path) => resolve(path).split('\\').join('/');

if (flag('setup')) {
  await setup(MODELS);
  process.exit(0);
}
/** what the canary's comparisons need of our pictures, copied into a folder of their own (before the main flow's
 *  top-level awaits: a const below them isn't defined yet when they call runCanary) */
const OUR_PICTURES = ['ours.png', 'ours-hair.png', 'ours-face.png', 'ours-depth.png', 'ours-parts.png', 'ours-clay.png',
  'points.json'];

const COMMANDS = { annotate, recon: reconCommand, dense: denseCommand, sidemap };
if (argv[0] in COMMANDS) {
  await withSession((session) => COMMANDS[argv[0]](session, argv.slice(1)));
  process.exit(0);
}

const REF = option('ref');
const TURN = option('turn');
const POINTS = option('points');
const CLS = option('class', 'warrior');
const TAG = option('tag', 'latest');
const RENDER_ONLY = flag('render-only');
const NO_RENDER = flag('no-render');
const FACE_ONLY = flag('face-only') || RENDER_ONLY;
const STUDIO = {
  fov: +option('fov', 14),
  // the key light's direction, as the reference is lit: degrees round from the front (+ from the picture's right), up
  keyAz: +String(option('key', '20,30')).split(',')[0],
  keyEl: +String(option('key', '20,30')).split(',')[1],
  // how strong the soft fill from all round is against the key (the shading across the face shows it)
  fill: +option('fill', 1.3),
  // both lights scaled together, so the forehead's lightness matches the reference's (a camera's exposure)
  exposure: +option('exposure', 1.3),
};
if (!RENDER_ONLY && !flag('canary') && (!REF || !existsSync(REF))) {
  console.error('facelab: --ref <reference picture> is required (a front view of a face)');
  process.exit(1);
}
const OUT = join(HERE, 'out', TAG);
mkdirSync(OUT, { recursive: true });
if (!RENDER_ONLY && !existsSync(join(MODELS, 'face_landmarker.task'))) {
  console.error('facelab: no face models: run `npm run facelab -- --setup` first');
  process.exit(1);
}

await withSession(async (session) => {
  // a turnaround's reference rebuilt in 3D, once per set of views (its side panel's turn decides where ours is shot)
  const rebuilt = TURN && !RENDER_ONLY ? await rebuildTurnaround(session) : null;
  const sideAz = option('side-az') ? +option('side-az') : rebuilt?.sideAz ?? 90;
  if (!NO_RENDER) {
    await shoot(session, { out: OUT, cls: CLS, size: +option('size', 1200), helm: flag('helm'), turn: Boolean(TURN),
      sideAz, faceOnly: FACE_ONLY, studio: STUDIO });
  }
  if (RENDER_ONLY) {
    console.log(`facelab: renders in ${OUT}`);
    return;
  }
  if (flag('canary')) {
    await runCanary(session);
    return;
  }
  const out = absolute(OUT);
  console.log(await session.run('compare', { reference: absolute(REF), out, tag: TAG }));
  if (!flag('face-only')) {
    for (const name of ['beard.txt', 'body.txt']) {
      if (!existsSync(join(OUT, name))) continue;
      const text = readFileSync(join(OUT, name), 'utf8');
      process.stdout.write(text);
      writeFileSync(join(OUT, 'report.txt'), readFileSync(join(OUT, 'report.txt'), 'utf8') + text);
    }
  }
  if (POINTS) console.log(await session.run('points', { points: absolute(POINTS), reference: absolute(REF), out }));
  if (TURN) {
    const prefix = absolute(TURN);
    console.log(await session.run('turn', { prefix, out, sideAz }));
    console.log(await session.run('sideOutline', { reference: `${prefix}side.png`, ours: `${out}/turn-sil.png`, out,
      clay: `${out}/turn-clay-${sideAz}.png` }));
    // (the three-quarter shown at the turn its reference was drawn at: Codex's clay turnaround's is about 30 degrees)
    console.log(await session.run('angles', { prefix, out, az34: +option('az34', 30), sideAz }));
  }
  if (rebuilt) {
    console.log(await session.run('dense', { out, recon: rebuilt.folder, cls: CLS,
      points: POINTS ? absolute(POINTS) : null }));
  }
  console.log(`facelab: sheets and report in ${OUT}`);
});

/** `work` with a session, which is closed after it whatever happens */
async function withSession(work) {
  const session = await startSession();
  try {
    await work(session);
  } finally {
    await session.close();
  }
}

/** the files the 3D rebuild is made by: a rebuild older than any of them is made again */
function reconSources() {
  const folder = join(HERE, 'analysis', 'recon');
  return readdirSync(folder).map((name) => join(folder, name));
}

/**
 * The turnaround rebuilt in 3D (`<prefix>recon/`), unless a rebuild newer than its views, its points and the
 * rebuild's code is there; the side panel's turn, which ours is shot at.
 */
async function rebuildTurnaround(session) {
  const views = ['front', '34', 'side'].map((view) => `${TURN}${view}.png`);
  const folder = `${TURN}recon`;
  // (recon.json is written last; the mesh beside it too, which a rebuild by the old recon.py never wrote)
  const done = join(folder, 'recon.json');
  const mesh = join(folder, 'recon-mesh.f32');
  const newer = (file) => existsSync(file) && (!existsSync(done) || statSync(file).mtimeMs > statSync(done).mtimeMs);
  if (!existsSync(join(MODELS, 'bfm.json'))) {
    console.warn('facelab: no face model for the 3D rebuild: run `npm run facelab -- --setup`');
    return null;
  }
  const sources = [...views, POINTS, ...reconSources()];
  if (!existsSync(done) || !existsSync(mesh) || sources.some((file) => file && newer(file))) {
    const spec = Object.fromEntries(['front', '34', 'side'].map((view, i) => [view, { path: absolute(views[i]) }]));
    console.log(await session.run('recon', { folder: absolute(folder), views: spec,
      points: POINTS ? absolute(POINTS) : null, freeScale: false }));
  }
  const side = Math.abs(JSON.parse(readFileSync(done, 'utf8')).yaw.side);
  return { folder: absolute(folder), sideAz: Math.min(90, Math.max(60, Math.round(side / 5) * 5)) };
}

/**
 * The harness checked on itself (canary.ts): our render compared with itself must read near zero everywhere, and
 * the same render with its jaw widened a known amount must read that much wider, its eyes unmoved.
 */
async function runCanary(session) {
  const self = `${OUT}-self`;
  mkdirSync(self, { recursive: true });
  for (const name of OUR_PICTURES) if (existsSync(join(OUT, name))) copyFileSync(join(OUT, name), join(self, name));
  const reference = absolute(join(OUT, 'ours.png'));
  await session.run('compare', { reference, out: absolute(self), tag: `${TAG} against itself` });
  const widened = `${OUT}-canary`;
  const widen = +option('widen', 0.12);
  await session.run('makeCanary', { from: absolute(OUT), to: absolute(widened), widen });
  await session.run('compare', { reference, out: absolute(widened), tag: `${TAG} with its jaw widened` });
  const verdict = await session.run('canaryCheck', { self: absolute(self), widened: absolute(widened), widen });
  console.log(verdict.text);
  writeFileSync(join(OUT, 'canary.txt'), verdict.text + '\n');
  if (!verdict.passed) process.exitCode = 1;
}

/** `annotate grid` / `annotate show`: points placed by hand on a reference, and checked */
async function annotate(session, args) {
  const [kind, picture, ...rest] = args;
  if (kind === 'grid') {
    const [x0, y0, x1, y1] = rest.slice(0, 4).map(Number);
    await session.run('annotateGrid', { picture: absolute(picture), box: [x0, y0, x1, y1],
      out: absolute(rest[4] ?? 'grid.png') });
  } else if (kind === 'show') {
    await session.run('annotateShow', { picture: absolute(picture), points: absolute(rest[0]), view: rest[1],
      out: absolute(rest[2] ?? 'points.png') });
  } else throw new Error('facelab: annotate grid|show');
}

/** `recon <dir> view=<picture>[:box] ...`: a turnaround rebuilt in 3D by hand (a box where no face is found) */
async function reconCommand(session, args) {
  const [folder, ...rest] = args;
  const views = {};
  for (const item of rest.filter((a) => !a.startsWith('--'))) {
    const [name, spec] = [item.slice(0, item.indexOf('=')), item.slice(item.indexOf('=') + 1)];
    // (the box after the last colon only when it's four numbers: a Windows path has a colon after its drive)
    const colon = spec.lastIndexOf(':');
    const tail = spec.slice(colon + 1);
    const boxed = colon > 1 && tail.split(',').length === 4;
    const path = absolute(boxed ? spec.slice(0, colon) : spec);
    views[name] = { path, box: boxed ? tail.split(',').map(Number) : null };
  }
  const points = rest.find((a) => a.startsWith('--points='))?.slice(9);
  console.log(await session.run('recon', { folder: absolute(folder), views, points: points ? absolute(points) : null,
    freeScale: rest.includes('--free-scale') }));
}

/** `dense <out dir> nearest <class>`: the real face nearest ours written as the fitter's target */
async function denseCommand(session, args) {
  const [out, recon, cls] = args;
  const from = recon === 'nearest' ? 'nearest' : absolute(recon);
  console.log(await session.run('dense', { out: absolute(out), recon: from, cls: cls ?? 'warrior', points: null }));
}

/** `sidemap <class> <out dir>`: the skin's mean curvature over the side of the head */
async function sidemap(session, args) {
  const [cls, out] = args;
  console.log(await session.run('sidemap', { cls, out: absolute(out) }));
}
