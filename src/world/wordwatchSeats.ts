// The four extra stools are furniture for the deal only. Do not register empty
// invisible seats with the village's click, path or interaction lists.
import type { Node } from '../engine/api/index.ts';
import type { Seat } from './seats';

const stools: { seat: Seat; root: Node }[] = [];
export function registerStool(index: number, seat: Seat, root: Node): void {
  root.visible = index < 4;
  stools[index] = { seat, root };
}
/** The stools registered, by their index (a room's build's, carried to the page: roomPack/carriers.ts). */
export const stoolsKept = (): [number, { seat: Seat; root: Node }][] =>
  [...stools.entries()].filter(([, stool]) => stool);
/** Stools registered elsewhere (a worker's build) kept as registered here. */
export function keepStools(kept: readonly [number, { seat: Seat; root: Node }][]): void {
  for (const [index, stool] of kept) stools[index] = stool;
}
export const tableSeat = (chair: number) => stools[chair]?.seat;
export function fillStools(players: readonly { chair: number }[]): void {
  stools.forEach(({ root }, i) => { root.visible = i < 4 || players.some(p => p.chair === i); });
}
