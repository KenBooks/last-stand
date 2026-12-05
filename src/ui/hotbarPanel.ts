// The skill bar drawn by the engine (ui/kit; #973), in the bottom bar between the health and the energy
// (`bottomBar.ts`): a tray of slots, each its skill's face (`slotFace.ts`), its cooldown's shade swept round from the
// top and the seconds left, its key. It was `#hotbar`'s `.slot`s, styled by `_hud.scss`, in px of the HUD's
// reference layout. The page's `#hotbar` stays, out of sight (`.kit-mirror`): `hud.ts` builds and writes it as
// before (`buildHotbar`, `updateHud`), and each slot here follows its slot there each frame (its classes, its
// cooldown's `--p`, its words). A slot takes no press (one there is the world's, core/input.ts's TIP_ONLY); the mouse
// over it is its page slot's, which opens its skill's tooltip (`tips` in kit/press.ts).
import { G } from '../state';
import { Panel } from './kit/panel';
import { warmPooledLabel } from './kit/labelPool';
import { noStandIn, standIn, tips, untipped } from './kit/press';
import type { TextStyle } from './overlay/paint';
import { uiScales } from './scale';
import { skillArt } from './skillArt';
import { FACE, artLoaded, faceKey, paintFace, type SlotFace } from './slotFace';
import { paintSlotShade } from './barFrames';
import {
  ORB, SLOT_FRAME, TRAY_CREST, TRAY_END, TRAY_INSET, TRAY_JEWEL, TRAY_RUNS, pieceSize, type PieceName,
} from './barPieces.ts';
import { SculptedPictures } from './barSculptArt';

/** the slot's side (its face and a 1 px black border), its gap after a separator (`.slot.sep`), the tray's gap and
 *  padding (top, sides, foot) */
const SLOT = 62;
const SEP = 10;
const GAP = 4;
const PAD: [number, number, number] = [8, 18, 5];
/** a slot's frame round it (`barPieces.ts`'s sculpted one) */
const BEVEL = SLOT_FRAME;
/** the key's tab under a slot, over the bevel's foot by `over` (its letter stood in the slot's corner before) */
const TAB = { h: 16, w: 22, over: 7 };
const TAB_FILL: [string, string] = ['#2a221c', '#0d0a08'];
const TAB_LINE = '#b8894a';
/** the tray: a dark-metal plate inside the sculpted frame (`traySculpt.ts`), whose moulding takes its border's
 *  room and its corners' radius; how far the frame's runs lap its ends, and how far under the tray's foot the
 *  jewel's middle hangs */
const BORDER = 3;
const RADIUS = 9;
const LAP = 3;
const JEWEL_UNDER = 1;
const TRAY: [string, string] = ['#2c2520', '#0c0a09'];
const TRAY_SHADOW = { blur: 14, y: 6, color: 'rgba(0,0,0,.8)' };
/** a cast's glow round its slot (`.slot.active`'s `0 0 12px rgba($highlight, .6)`) */
const CAST_GLOW = { blur: 12, color: 'rgba(240,200,96,.6)' };
const COOLDOWN = 'rgba(0,0,0,.78)';
const SECONDS: TextStyle = {
  face: 'display', size: 20, weight: 700, color: '#fff', shadows: [{ x: 0, y: 0, blur: 4, color: '#000' }],
};
const KEY: TextStyle = {
  face: 'body', size: 13, weight: 700, color: '#f6e4b4',
  shadows: [{ x: 0, y: 0, blur: 3, color: '#000' }, { x: 0, y: 0, blur: 3, color: '#000' }],
};

/** A slot drawn: its panels, the page's slot it follows, and cached DOM refs to avoid 28 `querySelector`s a frame. */
interface DrawnSlot {
  page: HTMLElement;
  /** the slot's bevel and key tab round it (what's taken away with it) */
  cell: Panel;
  root: Panel;
  face: Panel;
  cooldown: Panel;
  seconds: Panel;
  key: Panel;
  cdEl: HTMLElement | null;
  cdtEl: HTMLElement | null;
  keyEl: HTMLElement | null;
  /** cached last-seen DOM state to short-circuit unchanged slots without regex/style/say work */
  lastIconEl: HTMLElement | null;
  lastIconClass: string;
  lastIconBg: string;
  lastIconText: string;
  lastIconColor: string;
  lastArtReady: boolean;
  lastPageClass: string;
  lastCdP: string;
  lastCdt: string;
  lastKey: string;
}

/** The skill bar drawn: its ring (its outer panel), its tray, its slots. */
export interface Hotbar {
  root: Panel;
  tray: Panel;
  slots: DrawnSlot[];
  /** the frame's moulding along the tray's top and its foot between its ends, their pictures (made again as the
   *  tray's width changes) and the tray's width they were made for (with the canary's plant, `TRAY_ORNAMENTS`); the
   *  crest and the jewel, moved over the middle slot (`ornamentAt`) */
  runs: [Panel, Panel];
  runArt: SculptedPictures;
  framed: number;
  crest: Panel;
  jewel: Panel;
  /** the frame's sculpted pictures, and the slots' (made again with them) */
  art: SculptedPictures;
  slotArt: SculptedPictures;
}

/** The skill bar made in `parent`, standing for the page's `#hotbar`. */
export function makeHotbar(parent: Panel): Hotbar {
  // (its black ring and its shadow, laid out as if they weren't there, as CSS's box-shadow is)
  const root = new Panel(parent, { border: 1, margin: -1 }, { radius: RADIUS + 1, shadow: TRAY_SHADOW });
  const tray = new Panel(root, {
    position: 'relative', direction: 'row', alignItems: 'start', gap: GAP,
    padding: [PAD[0], PAD[1], PAD[2], PAD[1]], border: BORDER,
  });
  // (its plate, inside the frame's corners, then the frame over its edges and under its slots: its moulding along
  // the top and the foot, painted as the slots are known (`followFrame`), an end at each side over the bars' rails,
  // the crest and the jewel)
  new Panel(tray, { position: 'absolute', inset: 0 }, { fill: TRAY, radius: RADIUS });
  const art = new SculptedPictures();
  const runs: [Panel, Panel] = [new Panel(tray, { position: 'absolute' }), new Panel(tray, { position: 'absolute' })];
  const top = -BORDER - TRAY_END.up;
  for (const side of ['L', 'R'] as const) {
    const out = -BORDER - TRAY_END.out;
    const end = new Panel(tray, {
      position: 'absolute', inset: side === 'L' ? [top, 'auto', 'auto', out] : [top, out, 'auto', 'auto'],
      width: TRAY_END.w, height: TRAY_END.h,
    });
    art.show(end, `tray${side}`);
  }
  const ornament = (piece: PieceName): Panel => {
    const box = pieceSize(piece);
    const panel = new Panel(tray, { position: 'absolute', width: box.w, height: box.h });
    art.show(panel, piece);
    return panel;
  };
  const crest = ornament('crest');
  const jewel = ornament('jewel');
  const page = document.getElementById('hotbar');
  if (page) standIn(page, tray);
  const pictures = { art, runArt: new SculptedPictures(), slotArt: new SculptedPictures() };
  return { root, tray, slots: [], runs, framed: 0, crest, jewel, ...pictures };
}

/** A slot made at the tray's end for the page's slot `page`. */
function makeSlot(tray: Panel, page: HTMLElement, art: SculptedPictures): DrawnSlot {
  // (a column: the slot in its gold bevel, its key's tab under it)
  const cell = new Panel(tray, {
    direction: 'column', alignItems: 'center', margin: [0, 0, 0, page.classList.contains('sep') ? SEP : 0],
  });
  const bevel = new Panel(cell, { width: BEVEL, height: BEVEL, alignItems: 'center', justify: 'center' });
  // (the frame's picture in a panel of its own, which is as large as its pixels: the bevel keeps the slot's size)
  art.show(new Panel(bevel, { position: 'absolute', inset: [0, 'auto', 'auto', 0] }), 'slot');
  const root = new Panel(bevel, { width: SLOT, height: SLOT, border: 1, overflow: 'hidden' }, { border: '#000', radius: 3 });
  const inner = { position: 'absolute', inset: 0 } as const;
  const face = new Panel(root, { ...inner, width: FACE, height: FACE }, { radius: 2 });
  // (the bevel's shadow on the face, so it sits in its frame)
  new Panel(root, { ...inner, width: FACE, height: FACE }).picture('slotShade', FACE, FACE, paintSlotShade(FACE), true);
  const cooldown = new Panel(root, inner, { fill: COOLDOWN, radius: 2, sweep: 0 });
  const middle = new Panel(root, { ...inner, alignItems: 'center', justify: 'center' });
  const seconds = new Panel(middle, {});
  const tab = new Panel(cell, {
    minWidth: TAB.w, height: TAB.h, padding: [0, 5], margin: [-TAB.over, 0, 0, 0], border: 1,
    alignItems: 'center', justify: 'center',
  }, { fill: TAB_FILL, border: TAB_LINE, radius: 3, shadow: { blur: 4, color: 'rgba(0,0,0,.7)' } });
  const key = new Panel(tab, {});
  tips(root, page);
  return {
    page, cell, root, face, cooldown, seconds, key,
    cdEl: page.querySelector<HTMLElement>('.cd'),
    cdtEl: page.querySelector<HTMLElement>('.cdt'),
    keyEl: page.querySelector<HTMLElement>('.key'),
    lastIconEl: null,
    lastIconClass: '',
    lastIconBg: '',
    lastIconText: '',
    lastIconColor: '',
    lastArtReady: false,
    lastPageClass: '',
    lastCdP: '',
    lastCdt: '',
    lastKey: '',
  };
}

/** A slot taken away with its page slot. */
function dropSlot(slot: DrawnSlot): void {
  untipped(slot.root);
  noStandIn(slot.page);
  slot.cell.remove();
}

/** The address of a painted icon in `icon`'s background, if it has one. */
function artOf(icon: HTMLElement | null): string | undefined {
  const background = icon?.classList.contains('art') ? icon.style.backgroundImage : '';
  return /url\(["']?(.*?)["']?\)/.exec(background ?? '')?.[1];
}

/** Fast lookup of `.icon` inside a slot (placed first by `makeSkillSlot` / `setSlotFace`). */
function iconOf(page: HTMLElement): HTMLElement | null {
  const first = page.firstElementChild as HTMLElement | null;
  if (first?.classList.contains('icon')) return first;
  return page.querySelector<HTMLElement>('.icon');
}

/** What the page's slot shows now (a touch skill button's too, `touchPanels.ts`). */
export function faceOf(page: HTMLElement): SlotFace {
  const icon = iconOf(page);
  const art = artOf(icon);
  const looks = page.classList;
  return {
    art,
    glyph: art ? undefined : icon?.textContent ?? undefined,
    color: art ? undefined : icon?.style.color || undefined,
    nomana: looks.contains('nomana'),
    active: looks.contains('active'),
    busy: looks.contains('busy'),
  };
}

const NOTHING = (): void => undefined;

let warmKey = '';
let warmIdx = 0;

/** Pre-warms at most one un-cached skill icon of the current class per frame into `labelPool`, so even the very first
 *  weapon-style or staff-school switch in the chest hits the atlas with 0 repaints and 0 uploads. */
function warmOneSkillFace(): void {
  const player = G.player;
  const cls = player?.cls;
  if (!cls || !G.renderer) return;
  const paintRatio = G.renderer.getPixelRatio() * uiScales.hud;
  if (paintRatio <= 0) return;
  const k = `${cls.id}@${paintRatio}`;
  if (k !== warmKey) {
    warmKey = k;
    warmIdx = 0;
  }
  const skills = cls.skills;
  let warmed = 0;
  while (warmIdx < skills.length && warmed < 2) {
    const def = skills[warmIdx];
    const art = skillArt(def);
    const image = art ? artLoaded(art, NOTHING) : null;
    if (art && !image) return;
    warmIdx++;
    const nomana = player.energy < (def.channel ? def.cost * 0.2 : def.cost);
    const face: SlotFace = art
      ? { art, nomana, active: false, busy: false }
      : { glyph: def.icon.glyph, color: def.icon.color, nomana, active: false, busy: false };
    const fk = faceKey(face, !!image);
    const poolKey = `P|hud|${FACE}x${FACE}|${fk}`;
    if (warmPooledLabel(poolKey, 'hud', { w: FACE, h: FACE, paint: (c, scale) => paintFace(c, face, image, scale) }, paintRatio)) {
      warmed++;
    }
  }
}

/** A slot brought up to its page slot: its face, its cooldown, its words, its glow as it's cast. */
function followSlot(slot: DrawnSlot): void {
  const icon = iconOf(slot.page);
  const iconClass = icon?.className ?? '';
  const iconBg = icon?.style.backgroundImage ?? '';
  const iconText = icon?.textContent ?? '';
  const iconColor = icon?.style.color ?? '';
  const pageClass = slot.page.className;
  const cdP = slot.cdEl?.style.getPropertyValue('--p') ?? '';
  const cdt = slot.cdtEl?.textContent ?? '';
  const keyText = slot.keyEl?.textContent ?? '';
  const faceSame = slot.lastArtReady && icon === slot.lastIconEl
    && iconClass === slot.lastIconClass && iconBg === slot.lastIconBg && iconText === slot.lastIconText
    && iconColor === slot.lastIconColor && pageClass === slot.lastPageClass;
  if (!faceSame) {
    const face = faceOf(slot.page);
    // (loaded, it's painted at the next frame's follow)
    const image = face.art ? artLoaded(face.art, NOTHING) : null;
    slot.face.picture(faceKey(face, !!image), FACE, FACE, (c, scale) => paintFace(c, face, image, scale), true);
    slot.root.look({ shadow: face.active ? CAST_GLOW : undefined });
    slot.lastIconEl = icon;
    slot.lastIconClass = iconClass;
    slot.lastIconBg = iconBg;
    slot.lastIconText = iconText;
    slot.lastIconColor = iconColor;
    slot.lastPageClass = pageClass;
    slot.lastArtReady = !face.art || !!image;
  }
  if (cdP !== slot.lastCdP) {
    slot.lastCdP = cdP;
    const share = parseFloat(cdP) || 0;
    slot.cooldown.look({ sweep: share / 100 });
  }
  if (cdt !== slot.lastCdt) {
    slot.lastCdt = cdt;
    slot.seconds.say(cdt, SECONDS);
  }
  if (keyText !== slot.lastKey) {
    slot.lastKey = keyText;
    slot.key.say(keyText, KEY);
  }
}

/** The skill bar brought up to the page's `#hotbar`: its slots made again where the page's were, each followed. */
export function followHotbar(bar: Hotbar, page: HTMLElement): void {
  const kids = page.children;
  let count = 0;
  let same = true;
  for (let i = 0; i < kids.length; i++) {
    const child = kids[i] as HTMLElement;
    if (!child.classList.contains('slot')) continue;
    if (same && (count >= bar.slots.length || bar.slots[count].page !== child)) same = false;
    count++;
  }
  if (count !== bar.slots.length) same = false;
  if (!same) {
    for (const slot of bar.slots) dropSlot(slot);
    bar.slotArt.clear();
    const next: DrawnSlot[] = [];
    for (let i = 0; i < kids.length; i++) {
      const child = kids[i] as HTMLElement;
      if (child.classList.contains('slot')) next.push(makeSlot(bar.tray, child, bar.slotArt));
    }
    bar.slots = next;
    const lead = leadOf(next.map((slot) => slot.page));
    bar.tray.style({ padding: [PAD[0], PAD[1], PAD[2], PAD[1] + lead] });
  }
  for (const slot of bar.slots) followSlot(slot);
  followFrame(bar);
  bar.art.follow();
  bar.runArt.follow();
  bar.slotArt.follow();
  warmOneSkillFace();
}

/** An ornament and the middle it stands on, both as laid out (css px along `axis`): what the lab's check reads
 *  (`lab ui --states skillBar`). */
export interface Centred { what: string; axis: 'x' | 'y'; at: number; middle: number }

/** The canary's hold: how far off the middle slot the tray's crest is planted (px). */
export const TRAY_ORNAMENTS = { crestOff: 0 };

/** Where the tray's crest and jewel are laid, and the middle of the slot they stand over. */
export function trayOrnaments(bar: Hotbar): Centred[] {
  const scale = uiScales[bar.tray.scaled];
  const tray = bar.tray.rect();
  const crest = bar.crest.rect();
  const jewel = bar.jewel.rect();
  if (!tray || !crest || !jewel) return [];
  // (the slot nearest the tray's middle: the one `ornamentAt` picks)
  let middle = tray.x + tray.w / 2;
  let least = SEP * scale;
  for (const slot of bar.slots) {
    const box = slot.root.rect();
    if (!box) continue;
    const off = Math.abs(box.x + box.w / 2 - (tray.x + tray.w / 2));
    if (off < least) [middle, least] = [box.x + box.w / 2, off];
  }
  return [
    { what: "the tray's crest", axis: 'x', at: crest.x + TRAY_CREST.x * scale, middle },
    { what: "the tray's jewel", axis: 'x', at: jewel.x + TRAY_JEWEL.x * scale, middle },
  ];
}

/** The frame's moulding along the tray's top and foot painted for the tray's width now (again only as its slots
 *  change), from one end's piece to the other's and lapping both, and the crest and the jewel set over the middle
 *  slot. Places are from the tray's box's corner, which lies `BORDER` out from where its panels are laid from. */
function followFrame(bar: Hotbar): void {
  const width = hotbarWidth(bar);
  const framed = width + TRAY_ORNAMENTS.crestOff / 1000;
  if (bar.framed === framed) return;
  bar.framed = framed;
  const from = TRAY_END.w - TRAY_END.out - LAP;
  const length = width - from * 2;
  bar.runArt.clear();
  const top = -TRAY_END.up - BORDER;
  [TRAY_RUNS.upper, TRAY_RUNS.lower].forEach((rows, i) => {
    const run = bar.runs[i];
    bar.runArt.run(run, 'trayL', true, rows, { length, start: LAP, end: LAP }, (y, h) => {
      run.style({ inset: [top + y, 'auto', 'auto', from - BORDER], width: length, height: h });
    });
  });
  const middle = ornamentAt(bar.slots.map((slot) => slot.page)) - BORDER;
  const crestAt = middle - TRAY_CREST.x + TRAY_ORNAMENTS.crestOff;
  bar.crest.style({ inset: [TRAY_INSET - TRAY_CREST.y - BORDER, 'auto', 'auto', crestAt] });
  const foot = HOTBAR_HEIGHT + JEWEL_UNDER - TRAY_JEWEL.y - BORDER;
  bar.jewel.style({ inset: [foot, 'auto', 'auto', middle - TRAY_JEWEL.x] });
}

/** The tray's height (px): the bottom bar's row's, an orb's box (`ORB`), so the frame's ends meet the bars' rails
 *  row for row. */
export const HOTBAR_HEIGHT = BEVEL + TAB.h - TAB.over + PAD[0] + PAD[2] + BORDER * 2;
if (HOTBAR_HEIGHT !== ORB) throw new Error(`the skill tray is ${HOTBAR_HEIGHT} px tall, the bar's row ${ORB}`);


/** The tray's width with `bar`'s slots (px), as the page lays it out: its ring's room in the bottom bar. */
export const hotbarWidth = (bar: Hotbar): number => trayWidth(bar.slots.map((slot) => slot.page));

/** The tray's width with the page's `#hotbar` slots as they stand now (px): what the drawn tray will be once it
 *  follows them. */
export function pageHotbarWidth(page: HTMLElement): number {
  return trayWidth([...page.children].filter((child) => child.classList.contains('slot')));
}

/** The room kept before the first slot (px): as much as the separators in the tray's later half take (the
 *  potion's, after the keys), so the middle slot stays at the tray's middle. Without it the frame's sprig and the
 *  jewel under it were either at the tray's middle, 5 px beside the fourth slot's key (one reviewer's mistake), or
 *  over that slot, 5 px off the tray's middle (the next one's). */
function leadOf(slots: readonly Element[]): number {
  const later = slots.filter((slot, i) => i >= slots.length / 2 && slot.classList.contains('sep'));
  return later.length * SEP;
}

/** Where the tray's middle ornaments stand, from its left (px): over the slot nearest its middle where that slot
 *  is within a separator's width of it, the tray's middle otherwise (an even count of slots: between two). */
function ornamentAt(slots: readonly Element[]): number {
  const middle = trayWidth(slots) / 2;
  let x = BORDER + PAD[1] + leadOf(slots);
  let nearest = middle;
  let least = SEP;
  for (const slot of slots) {
    if (slot.classList.contains('sep')) x += SEP;
    const off = Math.abs(x + BEVEL / 2 - middle);
    if (off < least) [nearest, least] = [x + BEVEL / 2, off];
    x += BEVEL + GAP;
  }
  return nearest;
}

/** The tray's width with `slots`, the page's slot elements (px). */
function trayWidth(slots: readonly Element[]): number {
  const n = slots.length;
  const seps = slots.filter((slot) => slot.classList.contains('sep')).length;
  return BORDER * 2 + PAD[1] * 2 + leadOf(slots) + n * BEVEL + Math.max(0, n - 1) * GAP + seps * SEP;
}
