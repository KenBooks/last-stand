// Face harness: renders a hero's head in a studio (no biome, a grey backdrop, a soft key light from the front,
// the camera square to the face) and compares it with a reference picture, feature by feature (compare.py).
//
//   npm run facelab -- --setup                         once: the Python environment (tools/facelab/.venv)
//   npm run facelab -- --ref path/to/reference.jpg     render and compare (--class warrior, --tag name, --helm)
//   ... --turn path/to/head_                           and a turnaround's head views: head_front.png, head_34.png,
//                                                      head_side.png (cropped from one sheet, so at one scale)
//   ... --points path/to/points.json                   and landmarks placed by hand on the reference (annotate.py),
//                                                      against the model's own (landmarks.ts; points.py compares them)
//   With --turn the reference is also rebuilt in 3D (recon.py, kept in head_recon/ beside the views until they change)
//   and our head compared with it everywhere on its surface (dense.py); `node tools/facelab/fit.mjs <out dir>` then
//   fits the face's shape to it (see the README).
//
// It starts its own Vite dev server (a fresh one each run: a long-running one serves stale modules after edits)
// and the lab's headless browser (tools/lab/node/browser.mjs: Chromium in its native headless mode, no console
// window, its profile under tools/facelab/out). Output goes to tools/facelab/out/<tag>/: ours.png, the passes the
// comparison reads, the zoomed sheets and report.txt.
import { createServer } from 'vite';
import { launchBrowser, lowerProcesses, useLocalTemp } from '../lab/node/browser.mjs';
import { lowerPriority } from '../lab/node/priority.mjs';
import { spawnSync } from 'child_process';
import { existsSync, mkdirSync, writeFileSync, readFileSync, statSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';

// (below normal, as the lab runs, before Vite and the browser start: each inherits it)
lowerPriority();
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../..');
const arg = (name, def) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? def : process.argv[i + 1] ?? true; };
const flag = (name) => process.argv.includes(`--${name}`);
const VENV = join(HERE, '.venv'), PY = join(VENV, process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');

if (flag('setup')) {
  const sys = process.platform === 'win32' ? 'python' : 'python3';
  const run = (cmd, a) => { const r = spawnSync(cmd, a, { stdio: 'inherit' }); if (r.status) process.exit(r.status); };
  if (!existsSync(PY)) run(sys, ['-m', 'venv', VENV]);
  run(PY, ['-m', 'pip', 'install', '-q', '-r', join(HERE, 'requirements.txt')]);
  // the face model for rebuilding a reference in 3D (recon.py): the Basel Face Model as 3DDFA_V2 uses it, and its
  // network (the BFM's licence is for research: it stays in tools/facelab/models, never committed or shipped)
  const MODELS = join(HERE, 'models'), HF = 'https://huggingface.co/Stable-Human/3ddfa_v2/resolve/main/';
  mkdirSync(MODELS, { recursive: true });
  for (const f of ['bfm_noneck_v3.pkl', 'tri.pkl', 'param_mean_std_62d_120x120.pkl', 'resnet22.onnx']) {
    if (existsSync(join(MODELS, f))) continue;
    const r = await fetch(HF + f);
    if (!r.ok) { console.error(`facelab: couldn't fetch ${f} (${r.status})`); process.exit(1); }
    writeFileSync(join(MODELS, f), Buffer.from(await r.arrayBuffer()));
    console.log(`facelab: ${f}`);
  }
  console.log('facelab: ready');
  process.exit(0);
}

const REF = arg('ref'), TURN = arg('turn'), POINTS = arg('points'), CLS = arg('class', 'warrior'), TAG = arg('tag', 'latest'), SIZE = +arg('size', 1200), FOV = +arg('fov', 14);
// the key light's direction, as the reference is lit: degrees round from the front (+ from the picture's right) and up
const [KEY_AZ, KEY_EL] = String(arg('key', '20,30')).split(',').map(Number);
// how strong the soft fill from all round is against the key (the shading across the face in the report shows it: a
// reference whose sides darken more than ours as they turn from the light has less fill)
const FILL = +arg('fill', 1.3);
// both lights scaled together, so the forehead's lightness matches the reference's (a camera's exposure)
const EXPOSURE = +arg('exposure', 1.3);
// (the reference and the Python stages are the comparison's: `--render-only` takes the pictures alone; without the
// Python environment the pictures and the page's measures, beard.txt and body.txt, are still taken)
const RENDER_ONLY = flag('render-only');
if (!RENDER_ONLY && (!REF || !existsSync(REF))) {
  console.error('facelab: --ref <reference picture> is required (a front view of a face)');
  process.exit(1);
}
if (!RENDER_ONLY && !existsSync(PY)) console.warn('facelab: no Python environment: the comparison will be skipped');
const OUT = join(HERE, 'out', TAG);
mkdirSync(OUT, { recursive: true });
const QUIET = { ...process.env, GLOG_minloglevel: '3', TF_CPP_MIN_LOG_LEVEL: '3', PYTHONWARNINGS: 'ignore' };

// a turnaround's reference rebuilt in 3D, once per set of views (its side panel's turn decides where ours is shot from)
let REC = null, SIDE_AZ = 90;
if (TURN && !flag('render-only')) {
  const views = ['front', '34', 'side'].map((v) => `${TURN}${v}.png`), rec = `${TURN}recon`, done = join(rec, 'recon.json');
  const newer = (f) => existsSync(f) && (!existsSync(done) || statSync(f).mtimeMs > statSync(done).mtimeMs);
  if (!existsSync(join(HERE, 'models', 'resnet22.onnx'))) console.warn('facelab: no face model for the 3D rebuild: run `npm run facelab -- --setup`');
  else {
    if (!existsSync(done) || [...views, POINTS, join(HERE, 'recon.py')].some((f) => f && newer(f))) {
      const r = spawnSync(PY, [join(HERE, 'recon.py'), rec, ...views.map((f, i) => `${['front', '34', 'side'][i]}=${f}`), ...(POINTS ? [`--points=${POINTS}`] : [])], { stdio: ['ignore', 'inherit', 'pipe'], env: QUIET });
      if (r.status) { console.error(String(r.stderr)); process.exit(r.status); }
    }
    REC = rec;
    SIDE_AZ = Math.min(90, Math.max(60, Math.round(Math.abs(JSON.parse(readFileSync(done, 'utf8')).yaw.side) / 5) * 5));
  }
}
// (a side view known to be a true profile, such as Codex's clay turnaround: the fit put one at 70 degrees)
if (arg('side-az')) SIDE_AZ = +arg('side-az');

// the page must never capture the real pointer (the harness runs beside someone's desktop)
const NO_CAPTURE = () => {
  const no = () => Promise.resolve();
  for (const P of [Element.prototype, HTMLElement.prototype, HTMLCanvasElement.prototype]) {
    Object.defineProperty(P, 'requestPointerLock', { value: no, configurable: false, writable: false });
    Object.defineProperty(P, 'requestFullscreen', { value: no, configurable: false, writable: false });
  }
  if (navigator.keyboard) Object.defineProperty(navigator.keyboard, 'lock', { value: no, configurable: false });
};

// Each run boots a fresh page: generated references and harness environments need no watch. Vite's config merge can
// discard `watch: null`, so exclude those paths explicitly and don't follow a worktree's linked Python environment.
const ignored = ['**/.tmp/**', '**/.claude/**', '**/tools/facelab/**', '**/tools/lab/out/**', '**/tools/stalls/out/**', '**/dist/**'];
const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5198, strictPort: false, watch: { ignored, followSymlinks: false } } });
await server.listen();
const url = server.resolvedUrls.local[0];
useLocalTemp(join(HERE, 'out'));
const b = await launchBrowser();
try {
  const ctx = await b.newContext({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });
  await ctx.addInitScript(NO_CAPTURE);
  await ctx.addCookies([['last-stand-class', CLS], ['last-stand-biome', 'forest'], ['last-stand-quality', 'high']].map(([name, value]) => ({ name, value, url })));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  // (the grade's adaptation held off: the face's colours mustn't follow how much of the frame is dark hair)
  await p.goto(url + '?adapt=0', { timeout: 180000 });
  await lowerProcesses(b);
  await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 180000 });
  await p.waitForTimeout(2500);
  if (flag('helm')) await p.evaluate(async () => {
    const { makeItem } = await import('/src/loot/items.ts'); const { equipFromStash } = await import('/src/loot/profile.ts'); const { CLASSES } = await import('/src/data/classes/index.ts');
    const pr = __G.profile, it = makeItem({ slot: 'head', rarity: 'rare', ilvl: 5, cls: CLASSES[pr.classId] }); pr.stash.push(it); equipFromStash(pr, it.id); __G.player.recomputeStats(pr.equipped);
  });
  // the studio and its pictures, drawn by the engine in the page (pictures.ts, studio.ts): each a PNG handed back
  await p.evaluate(async (options) => {
    const pictures = await import('/tools/facelab/pictures.ts');
    window.__facelab = pictures;
    pictures.setUpStudio(options);
  }, { fov: FOV, keyAz: KEY_AZ, keyEl: KEY_EL, fill: FILL, exposure: EXPOSURE });
  // (the head turns to the nearest foe, sent far ahead: given time to)
  await p.waitForTimeout(1500);
  /** `name` of the page's pictures.ts called with `args`, its answer. */
  const inPage = (name, ...args) => p.evaluate(([fn, list]) => window.__facelab[fn](...list), [name, args]);
  /** `png` (base64) saved as `name` in the output. */
  const save = (name, png) => writeFileSync(join(OUT, name), Buffer.from(png, 'base64'));
  /** the studio's render as it's dressed now saved as `name` */
  const shootLit = async (name) => save(name, await inPage('litPicture'));
  /** a flat picture of what's worn now saved as `name` */
  const shootFlat = async (name) => save(name, await inPage('flatPicture'));
  await shootLit('ours.png');
  writeFileSync(join(OUT, 'points.json'), JSON.stringify(await inPage('facePoints')));
  // the same, in grey clay under the same light (no hair, no paint): how much of the face's light and shade is its shape
  await inPage('wear', 'clay');
  await shootLit('ours-clay.png');
  await inPage('takeOff');
  // the other views, which the reference doesn't show but the game does (from above and behind most of all): a three-
  // quarter view, the side, the back, and from above behind as the third-person camera sees it
  for (const [name, az, el] of [['three-quarter', 40, 5], ['side', 90, 0], ['back', 180, 10], ['above', 160, 50]]) {
    await inPage('setView', az, el);
    await shootLit(`view-${name}.png`);
  }
  // the shape alone, in grey clay (no hair, no paint) from all round, lit from high to one side: what the face's shape
  // is, which paint and hair hide
  await inPage('wear', 'clay');
  const CLAY_VIEWS = [['front', 0, 0], ['three-quarter-r', -35, 0], ['profile-r', -90, 0], ['three-quarter-l', 35, 0],
    ['profile-l', 90, 0], ['below', 0, -30], ['above', 0, 40]];
  for (const [name, az, el] of CLAY_VIEWS) {
    await inPage('setView', az, el);
    await inPage('setClayLight', az);
    await shootLit(`clay-${name}.png`);
  }
  await inPage('takeOff');
  await inPage('setClayLight', null);
  // a turnaround's views: ours at a sweep of three-quarter turns (turn.py picks the one matching the reference's) and the
  // side, as it looks and in clay, and the side's outline (the skin alone, and with the hair: flat pictures, read back
  // as the light they were drawn with, so the grade's tone curve and bloom don't blur the outline)
  if (TURN) {
    const AZ = [20, 25, 30, 35, 40, 45, 60, 65, 70, 75, 80, 85, 90];
    const turnPoints = {};
    for (const az of AZ) {
      await inPage('setView', az, 0);
      await shootLit(`turn-${az}.png`);
      turnPoints[az] = await inPage('turnPoints');
    }
    writeFileSync(join(OUT, 'turn-points.json'), JSON.stringify(turnPoints));
    await inPage('wear', 'clay');
    for (const az of AZ) {
      await inPage('setView', az, 0);
      await inPage('setClayLight', az);
      await shootLit(`turn-clay-${az}.png`);
    }
    await inPage('setClayLight', null);
    await inPage('setView', SIDE_AZ, 0);
    await inPage('wear', 'silhouette');
    await shootFlat('turn-sil.png');
    await inPage('wear', 'silhouetteHair');
    await shootFlat('turn-silhair.png');
    await inPage('takeOff');
  }
  await inPage('setView', 0, 0);
  // which mesh shows where, each in a flat colour (face red, the neck green, ears yellow, eyes cyan, hair blue, the rest
  // grey, the backdrop the studio's): what a surface in the picture actually is
  await inPage('wear', 'parts');
  await shootFlat('ours-parts.png');
  // the hair alone: white over black, everything else black (so what hides it still does)
  await inPage('wear', 'hair');
  await shootFlat('ours-hair.png');
  // the face's own skin alone, the hair taken off
  await inPage('wear', 'face');
  await shootFlat('ours-face.png');
  await inPage('takeOff');
  // the face's depth (white near) over a range just round the head, with no grade: where the jaw stands in front of
  // the neck the depth jumps, which is the jaw's outline as a photo shows it (depth.ts)
  save('ours-depth.png', await inPage('facesDepth'));
  const faceOnly = flag('face-only') || flag('render-only');
  // a beard of cards: its shape (beard.ts) at rest, over each body it may lie on (the chest item worn or not), and its
  // cards the body hides as the hero stands
  const beard = faceOnly ? null : await p.evaluate(async (cls) => {
    const B = await import('/tools/facelab/beard.ts'), { buildModel } = await import('/src/entities/models/index.ts'), { CLASSES } = await import('/src/data/classes/index.ts');
    const G = __G, who = CLASSES[cls].model;
    if (!G.player.model.root.getObjectByName('beard')) return null;
    const m = buildModel(who), out = [];
    for (const chest of [true, false]) {
      m.setGear({ ...G.player.gear, helm: false, chest, hands: true });
      out.push([chest ? 'chest item' : 'no chest item', B.measureBeard(m.root, who)]);
    }
    m.dispose?.();
    return { rest: out, hidden: B.measureBeard(G.player.model.root, who).hidden };
  }, CLS);
  if (beard) {
    const lines = ['', "beard (beard.ts; mm in the face's frame, at rest; widths against the jaw's)"];
    for (const [i, [name, b]] of beard.rest.entries()) {
      for (const [k, d] of [['front', b.front], ['side', b.sideView]]) writeFileSync(join(OUT, `beard-${k}-${i}.png`), Buffer.from(d.split(',')[1], 'base64'));
      lines.push(`  ${name} (beard-front-${i}.png, beard-side-${i}.png): ${b.len.toFixed(0)} mm below the chin, widest ${b.flare} of the jaw, rows split ${b.split}, full ${b.fill}`,
        `    tapering ${b.taper.join(' ')} (a quarter, half, three quarters, nine tenths down), cards hidden by the body ${b.hidden}`,
        `    cheek line at 20 30 40 50 mm out: ${b.cheek.join(' ')}, at the face's outline ${b.cheekOut}; side (back..front) ${b.side.join(', ')}; deepest ${b.depth} mm`);
    }
    lines.push(`  as the hero stands: cards hidden by the body ${beard.hidden}`);
    writeFileSync(join(OUT, 'beard.txt'), lines.join('\n') + '\n');
  }
  // the hair (hair.ts: a wig's edge, a bob's hem, the ears covered), the shoulders (shoulders.ts: the slope from the neck,
  // a coat hanger's bump) and the neck (neck.ts: its girth up from the collar against a man's, the seam into the head's
  // skin), on a model at rest, without armour and with the chest item
  const body = faceOnly ? null : await p.evaluate(async (cls) => {
    const Hm = await import('/tools/facelab/hair.ts'), Sh = await import('/tools/facelab/shoulders.ts'), Nk = await import('/tools/facelab/neck.ts'), { buildModel } = await import('/src/entities/models/index.ts'), { CLASSES } = await import('/src/data/classes/index.ts');
    const G = __G, who = CLASSES[cls].model, m = buildModel(who), out = { hair: null, shoulders: [], neck: [] };
    for (const chest of [false, true]) {
      m.setGear({ ...G.player.gear, helm: false, chest, hands: false });
      if (!chest) out.hair = Hm.measureHair(m.root, who);
      out.shoulders.push([chest ? 'chest item' : 'no chest item', Sh.measureShoulders(m)]);
      out.neck.push([chest ? 'chest item' : 'no chest item', Nk.measureNeck(m)]);
    }
    m.dispose?.();
    return out;
  }, CLS);
  if (body) {
    const h = body.hair, lines = ['', "hair (hair.ts; mm in the face's frame, at rest)"];
    if (h) lines.push(`  off the skin just behind the hairline (90th percentile): forehead ${h.edgeFront}, temples ${h.edgeTemple}`,
      `  locks' ends' heights (10th 50th 90th percentiles): at the sides ${h.endsSide.join(' ')}, behind ${h.endsBack.join(' ')}; ears covered ${h.ears}`);
    lines.push('shoulders (shoulders.ts; the front outline from the neck out)');
    for (const [name, sides] of body.shoulders) lines.push(`  ${name}: ` + sides.map((x) => `${x.side} slope ${x.slope} deg, bump ${x.bump} mm`).join('; '));
    lines.push("neck (neck.ts; girth as a share of the head's: a man's 0.69, 0.76 at the base; heights above the collar at the back)");
    for (const [name, n] of body.neck) {
      if (!n) { lines.push(`  ${name}: not measured`); continue; }
      lines.push(`  ${name}: head ${n.head} mm round; neck just above the collar ${n.base}, narrowest ${n.min} at ${n.minAt} mm, under the jaw ${n.top}, change ${n.taper} per 10 mm; collar ${n.c7} mm from a man's C7`,
        `    seam into the head's skin at ${n.seam.y.join(' ')} mm (10th 50th 90th round it): step ${n.seam.step} mm, crease ${n.seam.turn} deg, colour dE ${n.seam.dE}, relief above it ${n.seam.relief} deg, roughness ${n.seam.rough} over the neck's`,
        `    by sector (height/step/dE/L head/L neck/crease): ${n.seam.sectors}`);
    }
    writeFileSync(join(OUT, 'body.txt'), lines.join('\n') + '\n');
  }
  if (errs.length) console.error('facelab: page errors:', errs.join(' | '));
} finally {
  await b.close();
  await server.close();
}
if (RENDER_ONLY) { console.log(`facelab: renders in ${OUT}`); process.exit(0); }
if (!existsSync(PY)) {
  console.error(`facelab: renders and measures in ${OUT}; to compare, run \`npm run facelab -- --setup\` first`);
  process.exit(1);
}
const r = spawnSync(PY, [join(HERE, 'compare.py'), REF, OUT, TAG], { stdio: ['ignore', 'inherit', 'pipe'], env: { ...process.env, GLOG_minloglevel: '3', TF_CPP_MIN_LOG_LEVEL: '3', PYTHONWARNINGS: 'ignore' } });
if (r.status) { console.error(String(r.stderr)); process.exit(r.status); }
if (!flag('face-only')) for (const f of ['beard.txt', 'body.txt']) if (existsSync(join(OUT, f))) { const t = readFileSync(join(OUT, f), 'utf8'); process.stdout.write(t); writeFileSync(join(OUT, 'report.txt'), readFileSync(join(OUT, 'report.txt'), 'utf8') + t); }
if (POINTS) {
  const t = spawnSync(PY, [join(HERE, 'points.py'), POINTS, REF, OUT], { stdio: ['ignore', 'inherit', 'pipe'], env: { ...process.env, PYTHONWARNINGS: 'ignore' } });
  if (t.status) { console.error(String(t.stderr)); process.exit(t.status); }
}
if (TURN) {
  const t = spawnSync(PY, [join(HERE, 'turn.py'), TURN, OUT, String(SIDE_AZ)], { stdio: ['ignore', 'inherit', 'pipe'], env: QUIET });
  if (t.status) { console.error(String(t.stderr)); process.exit(t.status); }
  const o = spawnSync(PY, [join(HERE, 'outline.py'), `${TURN}side.png`, join(OUT, 'turn-sil.png'), OUT, join(OUT, `turn-clay-${SIDE_AZ}.png`)], { stdio: ['ignore', 'inherit', 'pipe'], env: QUIET });
  if (o.status) { console.error(String(o.stderr)); process.exit(o.status); }
  // (the three-quarter shown at the turn its reference was drawn at: Codex's clay turnaround's is about 30 degrees)
  const a = spawnSync(PY, [join(HERE, 'angles.py'), TURN, OUT, String(arg('az34', 30)), String(SIDE_AZ)], { stdio: ['ignore', 'inherit', 'pipe'], env: QUIET });
  if (a.status) { console.error(String(a.stderr)); process.exit(a.status); }
}
if (REC) {
  const t = spawnSync(PY, [join(HERE, 'dense.py'), OUT, REC, CLS, ...(POINTS ? [POINTS] : [])], { stdio: ['ignore', 'inherit', 'pipe'], env: QUIET });
  if (t.status) { console.error(String(t.stderr)); process.exit(t.status); }
}
console.log(`facelab: sheets and report in ${OUT}`);
