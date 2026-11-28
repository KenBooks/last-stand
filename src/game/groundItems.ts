// Items on the lobby floor. Gear thrown out of the stash lands here instead of vanishing, so it can be
// picked up again (click its name) or, in co-op, by a partner. Whatever is left there is lost when a run
// starts. In co-op every game shows every drop, and the host says who got one first (net/session).
import {
  Color, DynamicDrawUsage, Euler, Geometry, InstancedMesh, Mat4, mergeGeometries, Node, Quat, Raycaster,
  UnlitMaterial, Vec2, Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { G } from '../state';
import { additive } from '../core/materials';
import { radialDecal } from '../core/textures';
import { sfx } from '../core/audio';
import { ARENA, RUN } from '../data/balance';
import { CLASSES } from '../data/classes/index';
import { basesFor, newItemId, rarityOf } from '../loot/items';
import { takeForFloor } from '../loot/profile';
import { groundHeight } from '../world/ground';
import { resolveWorld } from '../world/collision';
import { project, floatText, onLayout } from '../ui/floaters';
import { hideTooltip, itemTooltip, itemTooltipHTML, moveTooltip, showTooltipAt, type TooltipContent } from '../ui/tooltip';
import { input, overPanels } from '../core/input';
import { pointOf } from '../ui/altCursor';
import { readCookie, writeCookie } from '../core/cookies';
import { itemIconImage } from '../ui/itemIcons';
import { Label, ORDER, labelAt, type LabelArt } from '../ui/overlay/layer';
import { drawText, measure, OUTLINE, roundRect, svgImage, type TextStyle } from '../ui/overlay/paint';
import { uiScales } from '../ui/scale';
import type { Item } from '../types';
import { hallOpen } from './hall';
import { emit } from '../events';

/** The floor is on show: in the lobby, and not while the hall of heroes stands in its place (a Greataxe thrown there
 *  showed its shaft and name among the heroes). */
const floorShown = (): boolean => G.mode === 'menu' && !hallOpen();

/** A drop as the games tell each other about it: the item, where it lies and where it was thrown from. */
export interface GroundDrop {
  id: string; item: Item; x: number; z: number; fx: number; fz: number;
  /** seconds left before it's lost (`LASTS` as it's thrown): told with it, so a game joining counts what's left */
  left?: number;
}

/** How a drop reaches the other games (set by net/session while in a room). */
export interface GroundNet {
  /** tell the others about a drop */
  dropped(d: GroundDrop): void;
  /** a guest asks the host for a drop (true); solo or on the host there's nobody to ask (false) */
  ask(id: string): boolean;
  /** the local player took a drop: the others remove it */
  taken(id: string): void;
}

/** metres: the farthest an item is thrown (dragged farther, it lands this far out that way) */
const THROW_MAX = 9;
/** seconds in the air */
const TOSS = 0.55;
/** a guest's request to the host: tried again after this long without an answer */
const ASK_AGAIN = 2;
/** drops the floor's meshes have room for at first (they double when it fills) */
const ROOM = 32;
/** seconds a drop lies on the floor before it's lost, its time left shown on its name (#736: "Any items that remain
 *  uncollected for 2 minutes should automatically despawn. A small countdown timer should be displayed") */
export const LASTS = 120;
/** the lab's canary (`lab ui --states floorDespawn --canary`): the drops' time held, none ever lost */
let clockHeld = false;
export function holdFloorClock(held: boolean): void { clockHeld = held; }

/** Ground item tags: shown over each drop, or hidden until hovered (pause menu's Settings, kept in a cookie). */
const TAGS_COOKIE = 'last-stand-floor-tags';
const tagsKept = typeof document === 'undefined' ? null : readCookie(TAGS_COOKIE);
let tagsOn = tagsKept !== 'off';
export const floorTags = (): boolean => tagsOn;
export function setFloorTags(on: boolean, persist = true): void {
  tagsOn = on;
  if (persist && typeof document !== 'undefined') writeCookie(TAGS_COOKIE, on ? 'on' : 'off');
}

/** most tags drawn at once (#997): the rest stay on the floor, hoverable, counted in one `+N more` */
const MAX_SHOWN = 15;
/** how near the pointer a drop's spot counts as hovering it when its tag isn't drawn (css px) */
const HOVER_PX = 30;
/** each candidate's place on the screen as last laid out (css px), for hovering what isn't drawn */
const screenAt = new Map<string, { x: number; y: number }>();
/** the `+N more` over a crowded floor, and what it last showed (repainted only as it changes) */
let moreLabel: Label | null = null;
let moreN = -1, moreRatio = 0;

interface Drop extends GroundDrop {
  /** its name over it, with its icon, in its rarity's colour (pickable: a click, or a tap and another) */
  label: Label;
  /** age (s): the toss, then the beam growing */
  t: number;
  /** when a guest last asked the host for it */
  asked: number;
  /** the canvas's pixels per px of its label its icon was made for (`iconRatio`) */
  ratio: number;
  /** seconds left before it's lost, and the whole second its label last showed */
  left: number;
  shownSecond: number;
}

const drops = new Map<string, Drop>();
let net: GroundNet | null = null;
let picked: (item: Item) => boolean = () => false;
/** drop ids: unique between games (a page tag) and within one */
const TAG = Math.random().toString(36).slice(2, 7);
let seq = 0;

/** A drop's pieces: the shard, the glow on the floor under it, the soft shaft of light (two crossed cards), and the
 *  landing ring shown while dragging an item onto the floor. */
type Part = 'shard' | 'glow' | 'beam' | 'ring';
const PARTS: Part[] = ['shard', 'glow', 'beam', 'ring'];
/** warm-up samples: `ring` shares `shard`'s material and vertex layout, so no extra pipeline is compiled */
const SAMPLE_PARTS: Part[] = ['shard', 'glow', 'beam'];
/** beads tracing the throw arc while dragging an item over the floor */
const ARC_DOTS = 5;

/** World-space landing preview shown while dragging an item over the open game field. */
interface DropPreview {
  item: Item;
  rawX: number;
  rawZ: number;
  x: number;
  z: number;
  t: number;
}
let preview: DropPreview | null = null;

/**
 * Every drop on the floor is drawn at once, one instanced mesh a piece, each drop coloured by its rarity. As meshes
 * of its own, each drop cost 8 draw calls (additive and double-sided, each piece was drawn twice), and 120 drops
 * added 10 to 14 ms to a frame; their light adds up in any order, so one pass a piece draws the same picture.
 */
let looks: { geo: Record<Part, Geometry>; mat: Record<Part, UnlitMaterial> } | null = null;
let meshes: Record<Part, InstancedMesh> | null = null;
/** the drops' colours are written again (one came or went, or the drag preview changed) */
let recolour = false;

/** `pick` puts a picked-up item in the stash; false when there's no room. */
export function initGround(pick: (item: Item) => boolean): void {
  picked = pick;
  bindPicking();
  onLayout(placeLabels);
}
export function setGroundNet(n: GroundNet | null): void { net = n; }

// the pieces' shapes and materials (white, all additive: the effects' own shader programs, coloured per drop)
function looksFor() {
  if (looks) return looks;
  const card = shapes.plane(1, 1);
  const geo = {
    shard: shapes.octahedron(0.09, 0).scale(1, 1.8, 1),
    glow: shapes.plane(1, 1).rotateX(-Math.PI / 2),
    beam: mergeGeometries([card, card.clone().rotateY(Math.PI / 2)])!,
    ring: shapes.ring(0.34, 0.44, 28).rotateX(-Math.PI / 2),
  };
  const soft = radialDecal('rgba(255,255,255,1)', 'rgba(255,255,255,0)', false);
  const shardMat = additive(0xffffff, 2.2);
  const mat = { shard: shardMat, glow: additive(0xffffff, 1, 0.55), beam: additive(0xffffff, 0.9, 0.5), ring: shardMat };
  mat.beam.map = mat.glow.map = soft;
  for (const m of [mat.shard, mat.glow, mat.beam]) m.forceSinglePass = true;
  looks = { geo, mat };
  return looks;
}

/** A piece's instanced mesh with room for `room` drops, each coloured on its own. */
function instanced(part: Part, room: number): InstancedMesh {
  const { geo, mat } = looksFor();
  const mesh = new InstancedMesh(geo[part], mat[part], room);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.setColorAt(0, new Color());
  // (the drops move every frame: drawn whatever the view rather than bounded afresh each time)
  mesh.frustumCulled = false;
  return mesh;
}

/** The pieces' meshes, with room for `count` drops (made afresh, twice as roomy, when they run out of it). */
function meshesFor(count: number): Record<Part, InstancedMesh> {
  if (meshes && count <= meshes.shard.instanceMatrix.count) return meshes;
  let room = meshes?.shard.instanceMatrix.count ?? ROOM;
  while (room < count) room *= 2;
  for (const part of PARTS) {
    if (!meshes) break;
    G.scene.remove(meshes[part]);
    meshes[part].dispose();
  }
  meshes = {
    shard: instanced('shard', room),
    glow: instanced('glow', room),
    beam: instanced('beam', room),
    ring: instanced('ring', 1),
  };
  for (const part of PARTS) G.scene.add(meshes[part]);
  recolour = true;
  return meshes;
}

/** Sample meshes for the load-time shader warm-up. */
export function groundSamples(): Node[] {
  return SAMPLE_PARTS.map((part) => instanced(part, 1));
}

/** The classes that can use an item (its base is one of theirs). */
const usersOf = (it: Item) => Object.values(CLASSES).filter((c) => basesFor(it.slot, c).includes(it.base));

const wallFrom = new Vec3(), wallTo = new Vec3();
const wallHit = { point: new Vec3(), normal: new Vec3(), t: 0, stone: false, name: '' };
const DROP_CLEAR = 0.35;
const DROP_RING = 0.75;

/** Keep a throw landing clear of walls between the hero and the target, static obstacles, and arena bounds. */
function clampDrop(px: number, pz: number, x: number, z: number): { x: number; z: number } {
  const r = Math.hypot(x, z), max = ARENA.radius - 1;
  if (r > max) { x *= max / r; z *= max / r; }
  if (G.arena && !G.arena.hallShown) {
    wallFrom.set(px, groundHeight(px, pz) + 0.9, pz);
    wallTo.set(x, groundHeight(x, z) + 0.5, z);
    if (G.arena.wall.cast(wallFrom, wallTo, wallHit)) {
      const dist = Math.hypot(x - px, z - pz);
      const stop = Math.max(0.8, wallHit.t * dist - 0.45);
      if (dist > 1e-4) {
        x = px + ((x - px) / dist) * stop;
        z = pz + ((z - pz) / dist) * stop;
      }
    }
    const pt = { x, z };
    resolveWorld(pt, DROP_CLEAR);
    x = pt.x; z = pt.z;
  }
  return { x, z };
}

const dropFree = (x: number, z: number): boolean => ![...drops.values()].some((d) => Math.hypot(d.x - x, d.z - z) < 0.7);

/** Deterministic landing spot for a dragged throw toward `at` (shared by `previewDrop` and `throwItem` so the
 *  preview ghost marks the exact spot where releasing the mouse lands the item). */
function dropSpot(at: { x: number; z: number }): { x: number; z: number } {
  const p = G.player;
  const dx = at.x - p.pos.x, dz = at.z - p.pos.z, dist = Math.hypot(dx, dz);
  const f = dist > 1e-4 ? Math.atan2(dx, dz) : p.facing;
  const reach = Math.min(THROW_MAX, Math.max(1.5, dist));
  const base = clampDrop(p.pos.x, p.pos.z, p.pos.x + Math.sin(f) * reach, p.pos.z + Math.cos(f) * reach);
  if (dropFree(base.x, base.z)) return base;
  for (let i = 0; i < 8; i++) {
    const a = f + (i * Math.PI) / 4;
    const cand = clampDrop(p.pos.x, p.pos.z, base.x + Math.sin(a) * DROP_RING, base.z + Math.cos(a) * DROP_RING);
    if (dropFree(cand.x, cand.z)) return cand;
  }
  return base;
}

/** Throw an item from the local player's stash onto the floor, towards `at` (dragged) or a couple of metres ahead. */
export function throwItem(item: Item, at?: { x: number; z: number }): void {
  const p = G.player;
  let spot: { x: number; z: number };
  if (at) {
    spot = dropSpot(at);
  } else {
    const sx = Math.sin(p.facing), sz = Math.cos(p.facing);
    spot = clampDrop(p.pos.x, p.pos.z, p.pos.x + sx * 2.4, p.pos.z + sz * 2.4);
    for (let i = 0; i < 8; i++) {
      const ahead = 2.4 + Math.random() * 0.8;
      const side = (Math.random() - 0.5) * 1.6;
      spot = clampDrop(p.pos.x, p.pos.z, p.pos.x + sx * ahead + sz * side, p.pos.z + sz * ahead - sx * side);
      if (dropFree(spot.x, spot.z)) break;
    }
  }
  const d: GroundDrop = { id: `${TAG}.${seq++}`, item, x: spot.x, z: spot.z, fx: p.pos.x, fz: p.pos.z, left: LASTS };
  addDrop(d);
  net?.dropped(d);
  emit('itemThrown', item);
}

/** Banked items neither store had room for (`bankItems` in loot/profile.ts) thrown about the hero as the lobby is
 *  entered (main.ts `enterMenu`): the floor's as anything thrown is, for its time (`LASTS`) and till a run starts. */
export function throwPending(): void { for (const it of takeForFloor()) throwItem(it); }

/** Show or clear the world-space drop landing preview ghost while dragging an item over the game field. */
export function previewDrop(item: Item | null, at?: { x: number; z: number } | null): void {
  if (!item || !at || !floorShown()) {
    if (!preview) return;
    preview = null;
    recolour = true;
    drawDrops();
    return;
  }
  const spot = dropSpot(at);
  const same = preview?.item === item;
  if (!same) recolour = true;
  preview = { item, rawX: at.x, rawZ: at.z, x: spot.x, z: spot.z, t: same ? preview!.t : 0 };
  drawDrops();
}

/** Current drop preview landing spot (read by lab checks). */
export const dropPreview = (): { x: number; z: number; rarity: Item['rarity'] } | null => (
  preview && floorShown() ? { x: preview.x, z: preview.z, rarity: preview.item.rarity } : null
);

const ray = new Raycaster(), ndc = new Vec2();
const FLOOR_STEPS = 24;
/** The floor under a point of the screen (client px), meeting its actual height (the village terrace, stairs,
 *  dais), or null when it points above the horizon. */
export function floorAt(cx: number, cy: number): { x: number; z: number } | null {
  ndc.set((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, G.camera);
  const { origin: o, direction: d } = ray.ray;
  if (d.y >= -1e-4) return null;
  const tBot = -o.y / d.y;
  if (tBot <= 0) return null;
  const top = Math.max(2.5, groundHeight(G.player.pos.x, G.player.pos.z) + 0.5);
  const tTop = Math.max(0, (top - o.y) / d.y);
  const hitAt = (t: number): boolean => o.y + d.y * t <= groundHeight(o.x + d.x * t, o.z + d.z * t);
  if (hitAt(tTop)) return { x: o.x + d.x * tTop, z: o.z + d.z * tTop };
  let lo = tTop, hi = tBot;
  for (let i = 1; i <= FLOOR_STEPS; i++) {
    const t = tTop + ((tBot - tTop) * i) / FLOOR_STEPS;
    if (hitAt(t)) { hi = t; break; }
    lo = t;
  }
  for (let i = 0; i < 6; i++) {
    const mid = (lo + hi) * 0.5;
    if (hitAt(mid)) hi = mid;
    else lo = mid;
  }
  return { x: o.x + d.x * hi, z: o.z + d.z * hi };
}

/** The canvas's pixels per px of a drop's label (the labels are drawn at the lobby's UI scale): its icon is made for
 *  it, so it's drawn at its own size. */
const iconRatio = (): number => G.renderer.getPixelRatio() * uiScales.ui;

/** how a drop's time left is written after its name: small, dim, lining digits */
const CLOCK_STYLE: TextStyle = { face: 'body', size: 11, color: '#b8b0a2', shadows: OUTLINE };
/** whole seconds as the label shows them: 1:59, 0:07 */
const clockOf = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** A drop's label, its icon made for `ratio` canvas pixels per px: its icon and name in its rarity's colour on a dark
 *  plate edged in it. */
function dropArt(d: Drop, ratio: number): LabelArt {
  const color = rarityOf(d.item.rarity).color;
  const style: TextStyle = { face: 'display', size: 13, color, shadows: OUTLINE };
  const name = measure(d.item.name, style), icon = 20, gap = 5;
  // (the time left after the name, small and dim, in whole seconds: 1:59)
  const clock = measure(clockOf(d.shownSecond), CLOCK_STYLE);
  const pad = { top: 2, right: 8, bottom: 2, left: 4 };
  const inner = Math.max(icon, name.h);
  const w = 2 + pad.left + icon + gap + name.w + gap + clock.w + pad.right, h = 2 + pad.top + inner + pad.bottom;
  const img = svgImage(itemIconImage(d.item, Math.ceil(icon * ratio)), () => d.label.show(dropArt(d, d.ratio)));
  return {
    w, h,
    paint(c, s) {
      roundRect(c, 0.5, 0.5, w - 1, h - 1, 3);
      c.fillStyle = 'rgba(12,11,14,.8)';
      c.fill();
      c.globalAlpha = 0.55;
      c.strokeStyle = color;
      c.lineWidth = 1;
      c.stroke();
      c.globalAlpha = 1;
      const x = 1 + pad.left, y = 1 + pad.top;
      if (img) c.drawImage(img, x, y + (inner - icon) / 2, icon, icon);
      drawText(c, name, x + icon + gap, y + (inner - name.h) / 2, style, s);
      drawText(c, clock, x + icon + gap + name.w + gap, y + (inner - clock.h) / 2, CLOCK_STYLE, s);
    },
  };
}

/** A drop appears: thrown from where it was thrown from, or already lying there (`toss` false). */
export function addDrop(g: GroundDrop, toss = true): void {
  if (drops.has(g.id)) return;
  const label = new Label(ORDER.floor);
  label.pickable = true;
  label.ax = label.ay = 0;
  label.sizedBy = 'ui';
  label.shown = false;
  const left = Math.max(0, Math.min(LASTS, g.left ?? LASTS));
  const d: Drop = { ...g, label, t: toss ? 0 : TOSS + 1, asked: -Infinity, ratio: iconRatio(), left, shownSecond: Math.ceil(left) };
  label.show(dropArt(d, d.ratio));
  drops.set(d.id, d);
  recolour = true;
  drawDrops();
}

/** A drop's card: the item, and what picking it up does (or who can). */
function cardOf(d: Drop): TooltipContent {
  const own = usersOf(d.item).some((c) => c.id === G.player.cls.id);
  const how = own ? (input.touchMode ? 'Tap again to pick it up' : 'Click to pick it up') : `Only a ${usersOf(d.item).map((c) => c.name).join(' or ') || 'nobody'} can use it`;
  return { ...(own ? itemTooltip(d.item)() : itemTooltipHTML(d.item)), foot: `${how}<br>Left on the floor, it's lost in ${clockOf(Math.ceil(d.left))} or when a run starts` };
}

/** Whether a drop's name is under a point of the page: a press there is the floor's (game/village.ts lets it by). */
export const dropNameAt = (x: number, y: number): boolean => !!dropAt(x, y);

/** The drop whose label is under a point of the page, in the lobby; else the drop whose spot is
 *  nearest to it (its tag hidden or capped), so hovering a shard shows its name and card. */
function dropAt(x: number, y: number): Drop | null {
  if (G.mode !== 'menu') return null;
  const l = labelAt(x, y);
  if (l) for (const d of drops.values()) if (d.label === l) return d;
  let best: Drop | null = null, near = HOVER_PX * HOVER_PX;
  for (const [id, s] of screenAt) {
    const dx = x - s.x, dy = y - s.y, q = dx * dx + dy * dy;
    if (q > near) continue;
    const d = drops.get(id);
    if (!d) continue;
    best = d;
    near = q;
  }
  return best;
}

/** the drop the mouse is over (its card shows), and the one a press began on */
let hovered: Drop | null = null, pressed: Drop | null = null;

/** The pointer over the floor's names: the mouse's card and cursor, a click to pick one up, a tap to show its card and
 *  another to take it. Their labels are drawn on the canvas, so they take the pointer before the game does (a press
 *  on one doesn't attack). */
function bindPicking(): void {
  const canvas = G.renderer.domElement;
  // (only where the game field itself is under the pointer: a panel or the touch controls over a name keep it; under
  // mouse look, at the crosshair or the cursor Alt holds, `pointOf`; a press on a panel the engine draws over the
  // world is the panel's: core/input.ts's overPanels)
  const over = (e: MouseEvent): Drop | null => {
    if (e.target !== canvas) return null;
    const at = pointOf(e);
    return overPanels.at(at.clientX, at.clientY) ? null : dropAt(at.clientX, at.clientY);
  };
  window.addEventListener('mousemove', (e) => {
    if (input.touchMode) return;
    const d = over(e);
    // (over a name the hero doesn't aim there, as over the page's own)
    if (d) input.mouse.overUI = true;
    if (d !== hovered) {
      hovered = d;
      // (set as it changes alone: cleared on every move, the stash's divider never kept its resize cursor)
      canvas.style.cursor = d ? 'var(--cursor-hand)' : '';
      if (d) showTooltipAt(cardOf(d), pointOf(e));
      else hideTooltip();
    } else if (d) moveTooltip(pointOf(e));
  });
  window.addEventListener('pointerdown', (e) => {
    // (a pick is the left button's or a finger's: the middle button's drag turns the camera from anywhere, and taken
    // here, a press on a name the camera's drag began on turned nothing)
    if (e.button !== 0) return;
    const d = over(e);
    pressed = d;
    if (!d) return;
    // (the game never sees it: no attack, no move stick, no closing of the card it shows)
    e.preventDefault();
    e.stopPropagation();
    if (e.pointerType === 'mouse') return;
    if (tapped !== d.id) {
      tapped = d.id;
      showTooltipAt(cardOf(d), { clientX: d.label.box.x + d.label.box.w - 6, clientY: d.label.box.y }, true);
      return;
    }
    tapped = null;
    pickUp(d);
  }, true);
  window.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || !pressed) return;
    const d = over(e);
    if (d === pressed) pickUp(d);
    pressed = null;
  }, true);
}

/** Take a drop off the floor (it's gone, or someone took it). Returns it, if it was there. */
export function removeDrop(id: string): GroundDrop | null {
  const d = drops.get(id);
  if (!d) return null;
  drops.delete(id);
  recolour = true;
  drawDrops();
  d.label.remove();
  if (hovered === d) hovered = null;
  hideTooltip();
  return { id: d.id, item: d.item, x: d.x, z: d.z, fx: d.fx, fz: d.fz, left: d.left };
}

/** The host gave us a drop: into the stash, or back on the floor at our feet if it has filled up meanwhile. */
export function receiveItem(item: Item): void {
  const it = { ...item, id: newItemId() };
  if (picked(it)) { sfx.pickup(); emit('itemTaken', it); return; }
  floatText(G.player.pos.x, 2.6, G.player.pos.z, 'Stash full', 'info', '#ffcf70');
  throwItem(it);
}

/** Everything on the floor, as the games tell each other about it (for a guest joining). */
export const groundDrops = (): GroundDrop[] => [...drops.values()].map((d) => ({ id: d.id, item: d.item, x: d.x, z: d.z, fx: d.fx, fz: d.fz, left: d.left }));

/** Whatever is left on the floor is lost (a run starts, or a guest leaves the host's lobby). */
export function clearGround(): void {
  if (preview) { preview = null; recolour = true; }
  for (const id of [...drops.keys()]) removeDrop(id);
  drawDrops();
}

const at = new Vec3(), turn = new Quat(), spin = new Euler(), size = new Vec3();
const placed = new Mat4(), unturned = new Quat();
/** a piece not shown yet: drawn as nothing */
const NONE = new Mat4().makeScale(0, 0, 0);
const tint = new Color(), ghostTint = new Color();

/** Puts drop `i`'s piece where it is now (`turn` as `spin`, or not turned without it). */
function place(mesh: InstancedMesh, i: number, sx: number, sy: number, sz: number, by?: Euler): void {
  mesh.setMatrixAt(i, placed.compose(at, by ? turn.setFromEuler(by) : unturned, size.set(sx, sy, sz)));
}

/** Drop `i`'s pieces: tossed through the air, then lying with its light growing over it. */
function pose(d: Drop, i: number, m: Record<Part, InstancedMesh>): void {
  const t = d.t, y0 = groundHeight(d.x, d.z);
  if (t < TOSS) {
    // an arc from the thrower's hand to the floor, the shard tumbling
    const k = t / TOSS;
    const y = (groundHeight(d.fx, d.fz) + 1.2) * (1 - k) + y0 * k + 1.6 * k * (1 - k) + 0.18;
    at.set(d.fx + (d.x - d.fx) * k, y, d.fz + (d.z - d.fz) * k);
    place(m.shard, i, 1, 1, 1, spin.set(t * 11, t * 7, 0));
    m.glow.setMatrixAt(i, NONE);
    m.beam.setMatrixAt(i, NONE);
    return;
  }
  const s = Math.min(1, (t - TOSS) / 0.4);   // the light grows once it lands
  at.set(d.x, y0 + 1.1 * s, d.z);
  place(m.beam, i, 0.45, 2.2 * s, 1);
  at.set(d.x, y0 + 0.04, d.z);   // clear of the floor: level with it, the two flicker in and out
  place(m.glow, i, 0.9 * s, 0.9 * s, 0.9 * s);
  at.set(d.x, y0 + 0.3 + Math.sin(t * 2.2) * 0.04, d.z);
  place(m.shard, i, 1, 1, 1, spin.set(0, t * 1.4, 0));
}

/** Every drop's pieces where they are now (and in its colour, once one came or went), plus the drag landing preview,
 *  shown in the lobby only. */
function drawDrops(): void {
  const showPreview = Boolean(preview && floorShown());
  if (!meshes && drops.size === 0 && !showPreview) return;
  const m = meshesFor(Math.max(1, drops.size + (showPreview ? 1 + ARC_DOTS : 0)));
  let i = 0;
  for (const d of drops.values()) {
    pose(d, i, m);
    if (recolour) {
      tint.set(rarityOf(d.item.rarity).color);
      m.shard.setColorAt(i, tint);
      m.glow.setColorAt(i, tint);
      m.beam.setColorAt(i, tint);
    }
    i++;
  }
  if (showPreview) {
    const pv = preview!;
    const y0 = groundHeight(pv.x, pv.z);
    const p = G.player;
    const yHand = groundHeight(p.pos.x, p.pos.z) + 1.2;
    const pulse = 1 + Math.sin(pv.t * 4.2) * 0.06;
    at.set(pv.x, y0 + 0.05, pv.z);
    place(m.ring, 0, pulse, 1, pulse);
    at.set(pv.x, y0 + 0.34 + Math.sin(pv.t * 3.0) * 0.04, pv.z);
    place(m.shard, i, 0.85, 0.85, 0.85, spin.set(0, pv.t * 1.8, 0));
    at.set(pv.x, y0 + 0.04, pv.z);
    place(m.glow, i, 0.9 * pulse, 0.9 * pulse, 0.9 * pulse);
    at.set(pv.x, y0 + 0.7, pv.z);
    place(m.beam, i, 0.34, 1.4, 1);
    const phase = (pv.t * 1.1) % 1;
    for (let b = 0; b < ARC_DOTS; b++) {
      const k = (b + phase) / ARC_DOTS;
      const fade = Math.sin(k * Math.PI);
      const s = 0.35 * (0.45 + 0.55 * fade);
      at.set(
        p.pos.x + (pv.x - p.pos.x) * k,
        yHand * (1 - k) + y0 * k + 1.6 * k * (1 - k) + 0.18,
        p.pos.z + (pv.z - p.pos.z) * k,
      );
      place(m.shard, i + 1 + b, s, s, s, spin.set(pv.t * 4 + b, pv.t * 3, 0));
    }
    if (recolour) {
      tint.set(rarityOf(pv.item.rarity).color);
      m.ring.setColorAt(0, ghostTint.copy(tint).multiplyScalar(0.65));
      m.shard.setColorAt(i, ghostTint.copy(tint).multiplyScalar(0.7));
      m.glow.setColorAt(i, ghostTint.copy(tint).multiplyScalar(0.65));
      m.beam.setColorAt(i, ghostTint.copy(tint).multiplyScalar(0.5));
      ghostTint.copy(tint).multiplyScalar(0.5);
      for (let b = 0; b < ARC_DOTS; b++) m.shard.setColorAt(i + 1 + b, ghostTint);
    }
  }
  const visible = floorShown();
  m.shard.count = drops.size + (showPreview ? 1 + ARC_DOTS : 0);
  m.glow.count = drops.size + (showPreview ? 1 : 0);
  m.beam.count = drops.size + (showPreview ? 1 : 0);
  m.ring.count = showPreview ? 1 : 0;
  for (const part of PARTS) {
    const mesh = m[part];
    mesh.visible = visible && mesh.count > 0;
    if (mesh.count > 0) {
      mesh.instanceMatrix.needsUpdate = true;
      if (recolour) mesh.instanceColor!.needsUpdate = true;
    }
  }
  recolour = false;
}

/** A `+N more` plate for a crowded floor: dim, small, the count lining. */
function moreArt(n: number): LabelArt {
  const style: TextStyle = { face: 'display', size: 12, color: '#b8b0a2', shadows: OUTLINE };
  const text = measure(`+${n} more`, style);
  const pad = { top: 2, right: 8, bottom: 2, left: 8 };
  const w = 2 + pad.left + text.w + pad.right, h = 2 + pad.top + text.h + pad.bottom;
  return {
    w, h,
    paint(c, s) {
      roundRect(c, 0.5, 0.5, w - 1, h - 1, 3);
      c.fillStyle = 'rgba(12,11,14,.8)';
      c.fill();
      c.globalAlpha = 0.55;
      c.strokeStyle = '#b8b0a2';
      c.lineWidth = 1;
      c.stroke();
      c.globalAlpha = 1;
      drawText(c, text, 1 + pad.left, 1 + pad.top, style, s);
    },
  };
}

/** The labels over the drops: the nearest `MAX_SHOWN` stacked where they would overlap (the nearest keep
 *  their place); the rest stay as shards, hoverable for their name and card, counted in one `+N more`.
 *  With tags off in Settings, none show until hovered. */
function placeLabels(): void {
  screenAt.clear();
  const candidates = [...drops.values()].filter((d) => {
    const on = d.t >= TOSS && floorShown();
    if (!on) d.label.shown = false;
    return on;
  }).map((d) => ({ d, s: project(d.x, groundHeight(d.x, d.z) + 0.5, d.z) })).filter(({ d, s }) => {
    if (s.behind) d.label.shown = false;
    else screenAt.set(d.id, { x: s.x, y: s.y });
    return !s.behind;
  });
  // tags off: the hovered drop alone shows, at its anchor
  if (!tagsOn) {
    if (!moreLabel) { moreLabel = new Label(ORDER.floor); moreLabel.sizedBy = 'ui'; moreLabel.ax = moreLabel.ay = 0; }
    moreLabel.shown = false;
    moreN = -1;
    const u = uiScales.ui, ratio = iconRatio();
    for (const { d, s } of candidates) {
      const el = d.label;
      if (d !== hovered) { el.shown = false; continue; }
      if (d.ratio !== ratio) { d.ratio = ratio; el.show(dropArt(d, ratio)); }
      const w = el.size.w * u, h = el.size.h * u;
      el.shown = true;
      el.x = s.x - w / 2;
      el.y = s.y - h;
    }
    return;
  }
  // nearest first for the cap, then laid out bottom-up so the nearest keep their place
  const px = G.player?.pos.x ?? 0, pz = G.player?.pos.z ?? 0;
  const near = [...candidates].sort((a, b) =>
    (Math.hypot(a.d.x - px, a.d.z - pz) - Math.hypot(b.d.x - px, b.d.z - pz)));
  const shownSet = new Set(near.slice(0, MAX_SHOWN).map(({ d }) => d.id));
  if (hovered && candidates.some(({ d }) => d === hovered)) shownSet.add(hovered.id);
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  const shown = candidates.filter(({ d }) => shownSet.has(d.id)).sort((a, b) => b.s.y - a.s.y);
  const u = uiScales.ui, ratio = iconRatio();
  for (const { d, s } of shown) {
    const el = d.label;
    el.shown = true;
    // (its icon made again for the canvas's new pixels: another screen, or the lobby's new scale)
    if (d.ratio !== ratio) { d.ratio = ratio; el.show(dropArt(d, ratio)); }
    // (stacked on the page, css px: the art's px at the lobby's scale)
    const w = el.size.w * u, h = el.size.h * u;
    const r = { x: s.x - w / 2, y: s.y - h, w, h };
    for (let i = 0; i < 20; i++) {
      const hit = placed.find((o) => r.x < o.x + o.w && o.x < r.x + r.w && r.y < o.y + o.h && o.y < r.y + r.h);
      if (!hit) break;
      r.y = hit.y - h - 2 * u;
    }
    placed.push(r);
    el.x = r.x;
    el.y = r.y;
  }
  for (const { d } of candidates) if (!shownSet.has(d.id) && d !== hovered) d.label.shown = false;
  // a hovered drop capped out still shows, at its anchor
  if (hovered && !shownSet.has(hovered.id)) {
    const at = screenAt.get(hovered.id);
    if (at) {
      const el = hovered.label;
      if (hovered.ratio !== ratio) { hovered.ratio = ratio; el.show(dropArt(hovered, ratio)); }
      const w = el.size.w * u, h = el.size.h * u;
      el.shown = true;
      el.x = at.x - w / 2;
      el.y = at.y - h;
    }
  }
  const hidden = candidates.length - shownSet.size;
  if (!moreLabel) { moreLabel = new Label(ORDER.floor); moreLabel.sizedBy = 'ui'; moreLabel.ax = moreLabel.ay = 0; }
  if (hidden <= 0 || placed.length === 0) { moreLabel.shown = false; moreN = -1; return; }
  if (hidden !== moreN || ratio !== moreRatio) { moreLabel.show(moreArt(hidden)); moreN = hidden; moreRatio = ratio; }
  // under the stack, by the shards: the stack's top runs off the screen, and the crest covers its head
  const bottom = placed.reduce((a, b) => (b.y > a.y ? b : a));
  const margin = 8;
  const w = moreLabel.size.w * u, h = moreLabel.size.h * u;
  moreLabel.shown = true;
  moreLabel.x = Math.max(margin, Math.min(window.innerWidth - w - margin, bottom.x + bottom.w / 2 - w / 2));
  moreLabel.y = Math.max(margin, Math.min(window.innerHeight - h - margin, bottom.y + bottom.h + 4 * u));
}

/** the label a touch tapped last: the next tap on it picks the item up */
let tapped: string | null = null;

/** The local player picks a drop up: into the inventory, if the class can use it and there's room. */
function pickUp(d: Drop): void {
  const p = G.player;
  if (G.mode !== 'menu' || d.t < TOSS || G.time - d.asked < ASK_AGAIN) return;
  const own = usersOf(d.item).some((c) => c.id === p.cls.id);
  if (!own || G.profile.inventory.length >= RUN.stores.inventory) {
    floatText(d.x, 1.6, d.z, own ? 'Inventory full' : `Not for a ${p.cls.name}`, 'info', '#ffcf70');
    return;
  }
  hideTooltip();
  // a guest asks the host, who may have given it to someone else already
  if (net?.ask(d.id)) { d.asked = G.time; return; }
  const g = removeDrop(d.id);
  if (!g) return;
  net?.taken(g.id);
  const it = { ...g.item, id: newItemId() };
  if (picked(it)) { sfx.pickup(); emit('itemTaken', it); }
}

/** Every frame: the drops' motion, drag preview animation, and labels. */
export function updateGround(dt: number): void {
  for (const d of [...drops.values()]) {
    d.t += dt;
    // (its time running out, its label painted again as each whole second goes; at none it's lost, on every game by
    // its own clock: what's lost was nobody's to keep)
    if (!clockHeld) d.left = Math.max(0, d.left - dt);
    if (d.left <= 0) {
      removeDrop(d.id);
      continue;
    }
    const second = Math.ceil(d.left);
    if (second !== d.shownSecond) {
      d.shownSecond = second;
      d.label.show(dropArt(d, d.ratio));
    }
    // the class on show can change (a class or save slot switch in the lobby): another class's drop dimmed
    d.label.alpha = usersOf(d.item).some((c) => c.id === G.player.cls.id) ? 1 : 0.6;
  }
  if (preview) {
    if (!floorShown()) {
      preview = null;
      recolour = true;
    } else {
      preview.t += dt;
      const spot = dropSpot({ x: preview.rawX, z: preview.rawZ });
      preview.x = spot.x;
      preview.z = spot.z;
    }
  }
  drawDrops();
}
