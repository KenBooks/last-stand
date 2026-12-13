// One shot of the actual relief, shared by all four modes. Distances in metres,
// layout in the kit's reference pixels. Fit the island between the two rails.
import { stageCamera } from '../core/renderer';
import type { BiomeId } from '../data/biomes';
import type { VillageObject } from '../data/village';
import { Vec3 } from '../engine/api/index.ts';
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

let framed: { hero: typeof G.player; idle: boolean; shown: boolean; w: number; h: number } | null = null;
const centre = new Vec3(), point = new Vec3(), eye = new Vec3();
let zoom = 1, focusX = 0, focusZ = 0, targetFov = 0;
let metresAcross = 0, metresDown = 0;
export const canPanTable = (): boolean => !!framed && zoom > 1.001;

// The board follows the hand. Reduce the available travel with magnification
// so zooming back to the overview always lands at the original centre.
function focus(x: number, z: number): void {
  const reach = Math.max(0, 1 - 1 / zoom);
  const dx = 0.94 * reach, dz = 0.54 * reach;
  focusX = Math.max(-dx, Math.min(dx, x));
  focusZ = Math.max(-dz, Math.min(dz, z));
}

export function panTable(dx: number, dy: number): void {
  if (!canPanTable()) return;
  focus(focusX - dx * metresAcross, focusZ - dy * metresDown);
  fitTable('pan');
}

export function zoomTable(factor: number, x: number, y: number): void {
  if (!framed || !Number.isFinite(factor)) return;
  const next = Math.max(0.78, Math.min(2.6, zoom * factor));
  if (next === zoom) return;
  // Bias the lens toward the piece under the pointer. Pull back to the original
  // centre on the way out, so a trip out and back never drifts off the table.
  const field = stacked() ? mapHeight() : tall() - header() - footer();
  const v = ((y / uiScales.ui - header()) / field - 0.5) * 1.1;
  const u = (x / innerWidth - 0.5) * (stacked() ? 1.68 : 2.3);
  const delta = 1 / Math.max(zoom, 1) - 1 / Math.max(next, 1);
  const keep = next >= zoom ? 1 : Math.max(0, 1 - 1 / next) / Math.max(0.0001, 1 - 1 / zoom);
  zoom = next;
  focus(focusX * keep + u * Math.max(delta, 0), focusZ * keep + v * Math.max(delta, 0));
  fitTable('zoom');
}

export function frameTable(table: VillageObject | null): void {
  if (!table) {
    if (!framed) return;
    stageCamera(null, reducedMotion());
    framed.hero.idle = framed.idle;
    framed.hero.show(framed.shown);
    framed = null;
    return;
  }
  if (framed) return;
  zoom = 1;
  focusX = focusZ = 0;
  const hero = G.player;
  framed = { hero, idle: hero.idle, shown: hero.obj.visible, w: 0, h: 0 };
  hero.walkTo = null;
  hero.vel.set(0, 0, 0);
  hero.idle = true;
  hero.show(false);
  centre.set(table.at[0], 0, table.at[1]);
  fitTable();
}

/** A portrait device puts the island above the two lists. Tilt the lens down to
 *  shift the island up, keeping the same north edge and both markers in shot. */
export function fitTable(action?: 'pan' | 'zoom'): void {
  if (!framed || (!action && framed.w === innerWidth && framed.h === innerHeight)) return;
  framed.w = innerWidth;
  framed.h = innerHeight;
  const w = wide(), h = tall(), portrait = stacked();
  const aperture = portrait ? w : w - 2 * rail();
  const field = portrait ? mapHeight() : h - header() - footer();
  const span = Math.max((portrait ? 1.68 : 1.36) * h / aperture, 1.02 * h / field) / zoom;
  const distance = 1.72, pitch = (portrait ? 48 : 63) * Math.PI / 180;
  const y = portrait ? header() + field / 2 : (h + header() - footer()) / 2;
  const tilt = pitch + Math.atan((0.5 - y / h) * span / distance);
  metresAcross = span * Math.cos(tilt - pitch) / innerHeight;
  metresDown = metresAcross * Math.cos(tilt - pitch) / Math.sin(pitch);
  eye.copy(centre).add(new Vec3(focusX, 0.86 + distance * Math.sin(pitch), 0.04 + focusZ + distance * Math.cos(pitch)));
  const look = eye.clone().add(new Vec3(0, -Math.sin(tilt), -Math.cos(tilt)).multiplyScalar(distance));
  targetFov = 360 / Math.PI * Math.atan(span / (2 * distance));
  stageCamera({ pos: eye.clone(), look, fov: targetFov, ease: action === 'pan' ? 0.085 : action === 'zoom' ? 0.32 : 1.15,
    straight: action === 'pan', leave: 0.95,
    arc: { out: 0.08, outMost: 0.24, up: 0.14, upMost: 0.38 } }, reducedMotion());
}

/** The plaque covers the tiny paper label. Only follow the lens during flight. */
export function bannerPosition(el: Element) {
  const id = el.getAttribute('data-b') as BiomeId;
  const width = id === 'crypt' ? 132 : 182, height = Math.max(58, 42 / uiScales.ui);
  if (framed && (G.camera.position.distanceToSquared(eye) > 1e-10 || Math.abs(G.camera.fov - targetFov) > 0.001)) runsOnTheClock();
  point.copy(tablePins[id]).add(centre).project(G.camera);
  const x = (point.x + 1) * wide() / 2, y = (1 - point.y) * tall() / 2;
  const edge = (stacked() ? 0 : rail() + 12) + width / 2;
  const top = header() + height / 2;
  const bottom = (stacked() ? header() + mapHeight() : tall() - footer()) - height / 2;
  const fit = (n: number, a: number, b: number) => Math.min(b, Math.max(a, Number.isFinite(n) ? n : a));
  return { width, height, inset: [fit(y, top, bottom) - height / 2, 'auto', 'auto', fit(x, edge, wide() - edge) - width / 2] as [number, 'auto', 'auto', number] };
}
