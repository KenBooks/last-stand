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

/** the slot's side and its gap after a separator (`.slot`, `.slot.sep`), the tray's gap and padding (`#hotbar`) */
const SLOT = 62;
const SEP = 10;
const GAP = 6;
const PAD: [number, number] = [7, 12];
/** the tray's border and its corners (`frame` in _mixins.scss: 2 px of the frame's dark) */
const BORDER = 2;
const RADIUS = 4;
const FRAME_DARK = '#4a3620';
const TRAY: [string, string] = ['#1a1614', '#0a0909'];
const TRAY_LINE = 'rgba(160, 124, 70, .6)';
const TRAY_SHADOW = { blur: 14, y: 6, color: 'rgba(0,0,0,.8)' };
/** a cast's glow round its slot (`.slot.active`'s `0 0 12px rgba($highlight, .6)`) */
const CAST_GLOW = { blur: 12, color: 'rgba(240,200,96,.6)' };
const COOLDOWN = 'rgba(0,0,0,.78)';
const SECONDS: TextStyle = {
  face: 'display', size: 20, weight: 700, color: '#fff', shadows: [{ x: 0, y: 0, blur: 4, color: '#000' }],
};
const KEY: TextStyle = {
  face: 'body', size: 12, weight: 700, color: '#fff',
  shadows: [{ x: 0, y: 0, blur: 3, color: '#000' }, { x: 0, y: 0, blur: 3, color: '#000' }],
};

/** A slot drawn: its panels, the page's slot it follows, and cached DOM refs to avoid 28 `querySelector`s a frame. */
interface DrawnSlot {
  page: HTMLElement;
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
}

/** The skill bar made in `parent`, standing for the page's `#hotbar`. */
export function makeHotbar(parent: Panel): Hotbar {
  // (its black ring and its shadow, laid out as if they weren't there, as CSS's box-shadow is)
  const root = new Panel(parent, { border: 1, margin: -1 }, { border: '#000', radius: RADIUS + 1, shadow: TRAY_SHADOW });
  const tray = new Panel(root, {
    position: 'relative', direction: 'row', alignItems: 'center', gap: GAP, padding: PAD, border: BORDER,
  }, { fill: TRAY, border: FRAME_DARK, radius: RADIUS });
  new Panel(tray, { position: 'absolute', inset: 0, border: 1 }, { border: TRAY_LINE, radius: RADIUS - BORDER });
  const page = document.getElementById('hotbar');
  if (page) standIn(page, tray);
  return { root, tray, slots: [] };
}

/** A slot made at the tray's end for the page's slot `page`. */
function makeSlot(tray: Panel, page: HTMLElement): DrawnSlot {
  const root = new Panel(tray, {
    width: SLOT, height: SLOT, border: 1, overflow: 'hidden', margin: [0, 0, 0, page.classList.contains('sep') ? SEP : 0],
  }, { border: '#000', radius: 3 });
  const inner = { position: 'absolute', inset: 0 } as const;
  const face = new Panel(root, { ...inner, width: FACE, height: FACE }, { radius: 2 });
  const cooldown = new Panel(root, inner, { fill: COOLDOWN, radius: 2, sweep: 0 });
  const middle = new Panel(root, { ...inner, alignItems: 'center', justify: 'center' });
  const seconds = new Panel(middle, {});
  const key = new Panel(root, { position: 'absolute', inset: ['auto', 4, 2, 'auto'] });
  tips(root, page);
  return {
    page, root, face, cooldown, seconds, key,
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
  slot.root.remove();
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
    const next: DrawnSlot[] = [];
    for (let i = 0; i < kids.length; i++) {
      const child = kids[i] as HTMLElement;
      if (child.classList.contains('slot')) next.push(makeSlot(bar.tray, child));
    }
    bar.slots = next;
  }
  for (const slot of bar.slots) followSlot(slot);
  warmOneSkillFace();
}

/** The tray's height (px), as the page lays it out: the bottom bar's row is as tall. */
export const HOTBAR_HEIGHT = SLOT + PAD[0] * 2 + BORDER * 2;

/** The tray's width with `bar`'s slots (px), as the page lays it out: its ring's room in the bottom bar. */
export const hotbarWidth = (bar: Hotbar): number => trayWidth(bar.slots.map((slot) => slot.page));

/** The tray's width with the page's `#hotbar` slots as they stand now (px): what the drawn tray will be once it
 *  follows them. */
export function pageHotbarWidth(page: HTMLElement): number {
  return trayWidth([...page.children].filter((child) => child.classList.contains('slot')));
}

/** The tray's width with `slots`, the page's slot elements (px). */
function trayWidth(slots: readonly Element[]): number {
  const n = slots.length;
  const seps = slots.filter((slot) => slot.classList.contains('sep')).length;
  return BORDER * 2 + PAD[1] * 2 + n * SLOT + Math.max(0, n - 1) * GAP + seps * SEP;
}
