// Face harness, the studio's pictures: the lobby booted with the hero, every place hidden, the head lit like a
// portrait and drawn by the engine (pictures.ts, studio.ts) from every view the comparison reads, and the page's own
// measures of the beard, hair, shoulders and neck (beard.ts, hair.ts, shoulders.ts, neck.ts: beard.txt, body.txt).
import { lowerProcesses } from '../lab/node/browser.mjs';
import { writeFileSync } from 'fs';
import { join } from 'path';

// the page must never capture the real pointer (the harness runs beside someone's desktop)
const NO_CAPTURE = () => {
  const no = () => Promise.resolve();
  for (const P of [Element.prototype, HTMLElement.prototype, HTMLCanvasElement.prototype]) {
    Object.defineProperty(P, 'requestPointerLock', { value: no, configurable: false, writable: false });
    Object.defineProperty(P, 'requestFullscreen', { value: no, configurable: false, writable: false });
  }
  if (navigator.keyboard) Object.defineProperty(navigator.keyboard, 'lock', { value: no, configurable: false });
};

// a turnaround's turns: three-quarters (turn.ts picks the one matching the reference's) and the side's
const TURNS = [20, 25, 30, 35, 40, 45, 60, 65, 70, 75, 80, 85, 90];
// the clay's views from all round: name, turn, height (degrees)
const CLAY_VIEWS = [['front', 0, 0], ['three-quarter-r', -35, 0], ['profile-r', -90, 0], ['three-quarter-l', 35, 0],
  ['profile-l', 90, 0], ['below', 0, -30], ['above', 0, 40]];
// the other views the game shows: a three-quarter, the side, the back, above behind as the third-person camera
const OTHER_VIEWS = [['three-quarter', 40, 5], ['side', 90, 0], ['back', 180, 10], ['above', 160, 50]];

/**
 * The studio's pictures and the page's measures written into `out`.
 * @param {import('./session.mjs').FacelabSession} session
 * @param {{ out: string, cls: string, size: number, helm: boolean, turn: boolean, sideAz: number, faceOnly: boolean,
 *   studio: object }} options the studio's lens and lights (`studio`: fov, keyAz, keyEl, fill, exposure)
 */
export async function shoot(session, options) {
  const { out, cls, size } = options;
  const context = await session.newContext(size);
  await context.addInitScript(NO_CAPTURE);
  const cookies = [['last-stand-class', cls], ['last-stand-biome', 'forest'], ['last-stand-quality', 'high']];
  await context.addCookies(cookies.map(([name, value]) => ({ name, value, url: session.url })));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  // (the grade's adaptation held off: the face's colours mustn't follow how much of the frame is dark hair)
  await page.goto(session.url + '?adapt=0', { timeout: 180000 });
  await lowerProcesses(session.browser);
  await page.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 180000 });
  await page.waitForTimeout(2500);
  if (options.helm) await wearHelm(page);
  await page.evaluate(async (studio) => {
    const pictures = await import('/tools/facelab/pictures.ts');
    window.__facelab = pictures;
    pictures.setUpStudio(studio);
  }, options.studio);
  // (the head turns to the nearest foe, sent far ahead: given time to)
  await page.waitForTimeout(1500);
  const camera = new StudioCamera(page, out);
  await camera.shootLit('ours.png');
  writeFileSync(join(out, 'points.json'), JSON.stringify(await camera.call('facePoints')));
  // the same, in grey clay under the same light (no hair, no paint): how much of the face's light and shade is its shape
  await camera.call('wear', 'clay');
  await camera.shootLit('ours-clay.png');
  await camera.call('takeOff');
  for (const [name, az, el] of OTHER_VIEWS) {
    await camera.call('setView', az, el);
    await camera.shootLit(`view-${name}.png`);
  }
  // the shape alone, in grey clay from all round, lit from high to one side: what the face's shape is
  await camera.call('wear', 'clay');
  for (const [name, az, el] of CLAY_VIEWS) {
    await camera.call('setView', az, el);
    await camera.call('setClayLight', az);
    await camera.shootLit(`clay-${name}.png`);
  }
  await camera.call('takeOff');
  await camera.call('setClayLight', null);
  if (options.turn) await shootTurns(camera, out, options.sideAz);
  await camera.call('setView', 0, 0);
  await shootFlats(camera);
  if (!options.faceOnly) {
    await measureBeard(page, cls, out);
    await measureBody(page, cls, out);
  }
  if (errors.length) console.error('facelab: page errors:', errors.join(' | '));
  await context.close();
}

/** a rare head item put on from the stash */
async function wearHelm(page) {
  await page.evaluate(async () => {
    const { makeItem } = await import('/src/loot/items.ts');
    const { equipFromStash } = await import('/src/loot/profile.ts');
    const { CLASSES } = await import('/src/data/classes/index.ts');
    const profile = __G.profile;
    const item = makeItem({ slot: 'head', rarity: 'rare', ilvl: 5, cls: CLASSES[profile.classId] });
    profile.stash.push(item);
    equipFromStash(profile, item.id);
    __G.player.recomputeStats(profile.equipped);
  });
}

/** The studio's page: its pictures.ts called, its pictures saved. */
class StudioCamera {
  constructor(page, out) {
    this.page = page;
    this.out = out;
  }

  /** `name` of the page's pictures.ts called with `args`, its answer */
  call(name, ...args) {
    return this.page.evaluate(([fn, list]) => window.__facelab[fn](...list), [name, args]);
  }

  /** a PNG (base64) saved as `name` */
  save(name, png) {
    writeFileSync(join(this.out, name), Buffer.from(png, 'base64'));
  }

  /** the studio's render as it's dressed now */
  async shootLit(name) {
    this.save(name, await this.call('litPicture'));
  }

  /** a flat picture of what's worn now */
  async shootFlat(name) {
    this.save(name, await this.call('flatPicture'));
  }
}

/**
 * a turnaround's views: ours at a sweep of turns as it looks and in clay, the model's points at each, and the side's
 * outline (the skin alone, and with the hair: flat pictures, read back as the light they were drawn with)
 */
async function shootTurns(camera, out, sideAz) {
  const turnPoints = {};
  for (const az of TURNS) {
    await camera.call('setView', az, 0);
    await camera.shootLit(`turn-${az}.png`);
    turnPoints[az] = await camera.call('turnPoints');
  }
  writeFileSync(join(out, 'turn-points.json'), JSON.stringify(turnPoints));
  await camera.call('wear', 'clay');
  for (const az of TURNS) {
    await camera.call('setView', az, 0);
    await camera.call('setClayLight', az);
    await camera.shootLit(`turn-clay-${az}.png`);
  }
  await camera.call('setClayLight', null);
  await camera.call('setView', sideAz, 0);
  await camera.call('wear', 'silhouette');
  await camera.shootFlat('turn-sil.png');
  await camera.call('wear', 'silhouetteHair');
  await camera.shootFlat('turn-silhair.png');
  await camera.call('takeOff');
}

/**
 * the flat passes: which mesh shows where (face red, neck green, ears yellow, eyes cyan, hair blue, the rest grey),
 * the hair alone (white over black, what hides it still black), the face's own skin alone; then the face's depth
 * (white near) rasterised on the CPU (depth.ts)
 */
async function shootFlats(camera) {
  await camera.call('wear', 'parts');
  await camera.shootFlat('ours-parts.png');
  await camera.call('wear', 'hair');
  await camera.shootFlat('ours-hair.png');
  await camera.call('wear', 'face');
  await camera.shootFlat('ours-face.png');
  await camera.call('takeOff');
  camera.save('ours-depth.png', await camera.call('facesDepth'));
}

/** a beard of cards: its shape at rest over each body it may lie on, and its cards the body hides (beard.txt) */
async function measureBeard(page, cls, out) {
  const beard = await page.evaluate(async (heroClass) => {
    const B = await import('/tools/facelab/beard.ts');
    const { buildModel } = await import('/src/entities/models/index.ts');
    const { CLASSES } = await import('/src/data/classes/index.ts');
    const G = __G;
    const who = CLASSES[heroClass].model;
    if (!G.player.model.root.getObjectByName('beard')) return null;
    const model = buildModel(who);
    const rest = [];
    for (const chest of [true, false]) {
      model.setGear({ ...G.player.gear, helm: false, chest, hands: true });
      rest.push([chest ? 'chest item' : 'no chest item', B.measureBeard(model.root, who)]);
    }
    model.dispose?.();
    return { rest, hidden: B.measureBeard(G.player.model.root, who).hidden };
  }, cls);
  if (!beard) return;
  const lines = ['', "beard (beard.ts; mm in the face's frame, at rest; widths against the jaw's)"];
  for (const [i, [name, b]] of beard.rest.entries()) {
    for (const [kind, url] of [['front', b.front], ['side', b.sideView]]) {
      writeFileSync(join(out, `beard-${kind}-${i}.png`), Buffer.from(url.split(',')[1], 'base64'));
    }
    lines.push(`  ${name} (beard-front-${i}.png, beard-side-${i}.png): ${b.len.toFixed(0)} mm below the chin, ` +
      `widest ${b.flare} of the jaw, rows split ${b.split}, full ${b.fill}`,
    `    tapering ${b.taper.join(' ')} (a quarter, half, three quarters, nine tenths down), cards hidden by the body ` +
      `${b.hidden}`,
    `    cheek line at 20 30 40 50 mm out: ${b.cheek.join(' ')}, at the face's outline ${b.cheekOut}; side ` +
      `(back..front) ${b.side.join(', ')}; deepest ${b.depth} mm`);
  }
  lines.push(`  as the hero stands: cards hidden by the body ${beard.hidden}`);
  writeFileSync(join(out, 'beard.txt'), lines.join('\n') + '\n');
}

/**
 * the hair (a wig's edge, a bob's hem, the ears covered), the shoulders (the slope from the neck, a coat hanger's
 * bump) and the neck (its girth up from the collar, the seam into the head's skin), on a model at rest, without
 * armour and with the chest item (body.txt)
 */
async function measureBody(page, cls, out) {
  const body = await page.evaluate(async (heroClass) => {
    const Hm = await import('/tools/facelab/hair.ts');
    const Sh = await import('/tools/facelab/shoulders.ts');
    const Nk = await import('/tools/facelab/neck.ts');
    const { buildModel } = await import('/src/entities/models/index.ts');
    const { CLASSES } = await import('/src/data/classes/index.ts');
    const G = __G;
    const who = CLASSES[heroClass].model;
    const model = buildModel(who);
    const found = { hair: null, shoulders: [], neck: [] };
    for (const chest of [false, true]) {
      model.setGear({ ...G.player.gear, helm: false, chest, hands: false });
      if (!chest) found.hair = Hm.measureHair(model.root, who);
      found.shoulders.push([chest ? 'chest item' : 'no chest item', Sh.measureShoulders(model)]);
      found.neck.push([chest ? 'chest item' : 'no chest item', Nk.measureNeck(model)]);
    }
    model.dispose?.();
    return found;
  }, cls);
  const h = body.hair;
  const lines = ['', "hair (hair.ts; mm in the face's frame, at rest)"];
  if (h) {
    lines.push(`  off the skin just behind the hairline (90th percentile): forehead ${h.edgeFront}, temples ${h.edgeTemple}`,
      `  locks' ends' heights (10th 50th 90th percentiles): at the sides ${h.endsSide.join(' ')}, behind ` +
        `${h.endsBack.join(' ')}; ears covered ${h.ears}`);
  }
  lines.push('shoulders (shoulders.ts; the front outline from the neck out)');
  for (const [name, sides] of body.shoulders) {
    lines.push(`  ${name}: ` + sides.map((x) => `${x.side} slope ${x.slope} deg, bump ${x.bump} mm`).join('; '));
  }
  lines.push("neck (neck.ts; girth as a share of the head's: a man's 0.69, 0.76 at the base; heights above the collar " +
    'at the back)');
  for (const [name, n] of body.neck) {
    if (!n) {
      lines.push(`  ${name}: not measured`);
      continue;
    }
    lines.push(`  ${name}: head ${n.head} mm round; neck just above the collar ${n.base}, narrowest ${n.min} at ` +
      `${n.minAt} mm, under the jaw ${n.top}, change ${n.taper} per 10 mm; collar ${n.c7} mm from a man's C7`,
    `    seam into the head's skin at ${n.seam.y.join(' ')} mm (10th 50th 90th round it): step ${n.seam.step} mm, ` +
      `crease ${n.seam.turn} deg, colour dE ${n.seam.dE}, relief above it ${n.seam.relief} deg, roughness ` +
      `${n.seam.rough} over the neck's`,
    `    by sector (height/step/dE/L head/L neck/crease): ${n.seam.sectors}`);
  }
  writeFileSync(join(out, 'body.txt'), lines.join('\n') + '\n');
}
