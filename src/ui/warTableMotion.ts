// One shot of the actual relief, shared by all four modes. Distances in metres,
// layout in the kit's reference pixels. Fit the island between the two rails.
import { stageCamera } from '../core/renderer';
import type { BiomeId } from '../data/biomes';
import type { VillageObject } from '../data/village';
import { Maths, Vec3 } from '../engine/api/index.ts';
import type { WarMode } from '../game/warTable';
import { G } from '../state';
import { tablePins } from '../world/warTablePins';
import { SHORT } from './controlsSheet';
import { reducedMotion } from './kit/motion';
import { runsOnTheClock } from './kit/sheetDirty';
import { uiScales } from './scale';

export const wide = (): number => innerWidth / uiScales.ui;
export const tall = (): number => innerHeight / uiScales.ui;
export const stacked = (): boolean => wide() < 1060 || tall() > wide();
export const large = (): boolean => !SHORT() && wide() >= 1360;
export const rail = (): number => stacked() ? (wide() - 30) / 2 : Math.min(wide() * 0.255, large() ? 330 : 302);
export const header = (): number => Math.max(SHORT() ? 58 : 68, 40 / uiScales.ui);
export const footer = (): number => SHORT() ? 68 : 78;
export const mapHeight = (): number => stacked() ? Math.min(tall() * 0.38, wide() * 0.5) : 0;

export function switchWarTab(card: HTMLElement, mode: WarMode): void {
  const layout = mode === 'survival' || mode === 'gauntlet' ? 'timed' : mode;
  if (card.dataset.mode !== layout) card.dataset.mode = layout;
}

let framed: { hero: typeof G.player; idle: boolean; w: number; h: number } | null = null;
const centre = new Vec3(), point = new Vec3(), eye = new Vec3();
let zoom = 1, focusX = 0, focusZ = 0, targetFov = 0;
let yaw = 0, elevation = 0;
// In the stacked layout the bottom half of the view looks down at the hero.
// Lift the camera above the head and frame the same span with a longer lens.
const overviewDistance = () => stacked() ? 2.28 : 1.72;
let metresAcross = 0, metresDown = 0, overviewSpan = 0;
export const canPanTable = (): boolean => !!framed && zoom > 1.001;

// Let the hand reach the coasts, returning to the centre at overview scale.
function focus(x: number, z: number): void {
  const reach = Math.max(0, 1 - 1 / zoom);
  const dx = 0.94 * reach, dz = 0.54 * reach;
  focusX = Math.max(-dx, Math.min(dx, x));
  focusZ = Math.max(-dz, Math.min(dz, z));
}

export function panTable(dx: number, dy: number): void {
  if (!canPanTable()) return;
  const x = focusX, z = focusZ;
  moveFocus(-dx * metresAcross, -dy * metresDown);
  if (focusX !== x || focusZ !== z) fitTable('drag');
}

// Pan and zoom in the screen's axes even after the player turns the map.
function moveFocus(across: number, down: number): void {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  focus(focusX + across * c + down * s, focusZ - across * s + down * c);
}

export function orbitTable(dx: number, dy: number): void {
  if (!framed) return;
  const { basePitch, minPitch, maxPitch } = lens(zoom);
  yaw = Maths.clamp(yaw - Maths.degToRad(dx * 150 / innerWidth), -Math.PI / 3, Math.PI / 3);
  elevation = Maths.clamp(elevation - dy * 100 / innerHeight, minPitch - basePitch, maxPitch - basePitch);
  fitTable('drag');
}

// Along the bearing from the target to the eye, keep the lens on the table
// side of the hero's shoulders or above the head. Ease off as we orbit past.
function clearHero(distance: number): number {
  const x = G.player.pos.x - centre.x - focusX, z = G.player.pos.z - centre.z - 0.04 - focusZ;
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const along = x * s + z * c, side = Math.abs(x * c - z * s);
  if (along <= 0 || along >= distance + 0.34 || side >= 0.55) return 0;
  const inside = Math.acos(Math.max(0, along - 0.34) / distance);
  const above = Math.atan2(1.6, along - 0.2);
  return Maths.radToDeg(Math.min(inside, above)) * (1 - Maths.smoothstep(side, 0.2, 0.55));
}

// Lower the eye past the overview so the player sees the fronts of the cottages.
// In portrait the lens looks below the island to place it above the two lists.
function lens(magnification: number) {
  const h = tall(), portrait = stacked();
  const field = portrait ? mapHeight() : h - header() - footer();
  const span = overviewSpan / magnification;
  const close = Maths.smoothstep(magnification, 2.5, 8);
  const distance = Maths.lerp(overviewDistance(), 0.84, close);
  const shift = Math.atan((0.5 - (header() + field / 2) / h) * span / distance);
  const basePitch = Maths.lerp(63, 33, close);
  const minPitch = Maths.lerp(45, 26, Maths.smoothstep(magnification, 1, 4));
  const maxPitch = Math.min(76, 87 - Maths.radToDeg(shift));
  const pitch = Maths.degToRad(Math.min(maxPitch, Math.max(basePitch + elevation, minPitch, clearHero(distance))));
  return { span, distance, pitch, tilt: pitch + shift, basePitch, minPitch, maxPitch };
}

// Intersect the pointer ray with the surface at each end of a zoom step.
// The camera changes height and pitch as well as field of view.
function underPointer(magnification: number, x: number, y: number) {
  const { span, distance, pitch, tilt } = lens(magnification);
  const v = (y / innerHeight - 0.5) * span;
  const scale = distance * Math.sin(pitch) / (distance * Math.sin(tilt) + v * Math.cos(tilt));
  return {
    x: (x - innerWidth / 2) * span / innerHeight * scale,
    z: distance * Math.cos(pitch) + (v * Math.sin(tilt) - distance * Math.cos(tilt)) * scale,
  };
}

export function zoomTable(factor: number, x: number, y: number): void {
  if (!framed || !Number.isFinite(factor)) return;
  const next = Math.max(0.78, Math.min(10, zoom * factor));
  if (next === zoom) return;
  const previous = zoom;
  zoom = next;
  if (next > previous && next > 1) {
    const before = underPointer(Math.max(1, previous), x, y), after = underPointer(next, x, y);
    moveFocus(before.x - after.x, before.z - after.z);
  } else if (next < previous) {
    const keep = next <= 1 ? 0 : (1 - 1 / next) / (1 - 1 / previous);
    focus(focusX * keep, focusZ * keep);
    yaw *= keep;
    elevation *= keep;
  }
  fitTable('zoom');
}

export function frameTable(table: VillageObject | null): void {
  if (!table) {
    if (!framed) return;
    stageCamera(null, reducedMotion());
    framed.hero.idle = framed.idle;
    if (framed.hero === G.player) framed.hero.model.setGear?.(framed.hero.gear);
    framed = null;
    return;
  }
  if (framed) return;
  zoom = 1;
  focusX = focusZ = yaw = elevation = 0;
  const hero = G.player;
  framed = { hero, idle: hero.idle, w: 0, h: 0 };
  hero.walkTo = null;
  hero.vel.set(0, 0, 0);
  hero.idle = true;
  // As when studying a book, leave the hero in the room but clear the hands
  // so carried gear cannot stand between the lens and the miniatures.
  hero.model.setGear?.({ ...hero.gear, weapon: null, offWeapon: null, shield: false, twoHanded: false });
  centre.set(table.at[0], 0, table.at[1]);
  fitTable();
}

export function fitTable(action?: 'drag' | 'zoom'): void {
  if (!framed || (!action && framed.w === innerWidth && framed.h === innerHeight)) return;
  framed.w = innerWidth;
  framed.h = innerHeight;
  const aperture = stacked() ? wide() : wide() - 2 * rail();
  const field = stacked() ? mapHeight() : tall() - header() - footer();
  overviewSpan = Math.max((stacked() ? 1.68 : 1.36) * tall() / aperture, 1.02 * tall() / field);
  const { span, distance, pitch, tilt } = lens(zoom);
  metresAcross = span * Math.cos(tilt - pitch) / innerHeight;
  metresDown = metresAcross * Math.cos(tilt - pitch) / Math.sin(pitch);
  const s = Math.sin(yaw), c = Math.cos(yaw), reach = distance * Math.cos(pitch);
  eye.set(centre.x + focusX + s * reach, 0.846 + distance * Math.sin(pitch), centre.z + 0.04 + focusZ + c * reach);
  const look = new Vec3(-s * Math.cos(tilt), -Math.sin(tilt), -c * Math.cos(tilt)).multiplyScalar(distance).add(eye);
  targetFov = 360 / Math.PI * Math.atan(span / (2 * distance));
  stageCamera({ pos: eye.clone(), look, fov: targetFov, ease: action === 'drag' ? 0.085 : action === 'zoom' ? 0.32 : 1.15,
    straight: !!action, leave: 0.95,
    arc: { out: 0.08, outMost: 0.24, up: 0.14, upMost: 0.38 } }, reducedMotion());
}

/** Follow the paper banners, easing the plaques inward as their flags go offscreen. */
export function bannerPosition(el: Element) {
  const id = el.getAttribute('data-b') as BiomeId;
  if (framed && (G.camera.position.distanceToSquared(eye) > 1e-10 || Math.abs(G.camera.fov - targetFov) > 0.001)) runsOnTheClock();
  const margin = stacked() ? 0 : rail() + 12;
  const field = stacked() ? mapHeight() : tall() - header() - footer();
  const span = 2 * overviewDistance() * Math.tan(Maths.degToRad(G.camera.fov / 2));
  const close = Maths.smoothstep(overviewSpan / span, 1, 2.3);
  const height = Math.max(58, 42 / uiScales.ui), gap = height + 8;
  const inset = close * Math.max(0, field - height - gap) * 0.16;
  const top = header() + height / 2 + inset, bottom = header() + field - height / 2 - inset;
  function pin(which: BiomeId, width: number) {
    point.copy(tablePins[which]).add(centre).applyMatrix4(G.camera.matrixWorldInverse);
    point.z = Math.min(-0.01, point.z);
    point.applyMatrix4(G.camera.projectionMatrix);
    const edge = margin + width / 2 + close * Math.max(0, wide() - 2 * margin - width) * 0.12;
    return {
      width, x: Maths.clamp((point.x + 1) * wide() / 2, edge, wide() - edge),
      y: Maths.clamp((1 - point.y) * tall() / 2, top, bottom),
    };
  }
  // At a corner of a rotated map both flags may project onto the same edge.
  const crypt = pin('crypt', 132), forest = pin('forest', 182);
  if (Math.abs(forest.x - crypt.x) < (crypt.width + forest.width) / 2 + 8 && Math.abs(forest.y - crypt.y) < gap) {
    const mid = Maths.clamp((forest.y + crypt.y) / 2, top + gap / 2, bottom - gap / 2);
    crypt.y = mid - gap / 2;
    forest.y = mid + gap / 2;
  }
  const { x, y, width } = id === 'crypt' ? crypt : forest;
  return { width, height, inset: [y - height / 2, 'auto', 'auto', x - width / 2] as [number, 'auto', 'auto', number] };
}
