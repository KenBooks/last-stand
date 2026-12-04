// What takes E from the village's objects for a frame (game/village.ts reads it): the tavern's mug the pointer is on,
// taken up by E where Bertram would otherwise be talked to (world/tavernKeeper.ts). Imports nothing, so a world module
// can register without bringing the village's in.

const takers: (() => boolean)[] = [];

/** `taker` asked each frame whether E is its, not the village object's near (and, sat, left to it: `usedWhileSat`) */
export function takeKeyWhen(taker: () => boolean): void {
  takers.push(taker);
}

/** whether something registered other than `self` takes E this frame (a taker that gives way to the others asks it) */
export function keyTakenExcept(self: () => boolean): boolean {
  return takers.some((taker) => taker !== self && taker());
}

/** whether something registered takes E this frame */
export function keyTaken(): boolean {
  return takers.some((taker) => taker());
}

/** A use the touch Use button offers in the village's object's place: what it says and what it does. */
export interface UseOffer { verb: string; use(): void }
const useOffers: (() => UseOffer | null)[] = [];

/** `offer` asked each frame for what the touch Use button does in place of the village object near (a partner
 *  inspected: ui/screens/inspect), as `takeKeyWhen`'s taker takes E */
export function offerUseWhen(offer: () => UseOffer | null): void {
  useOffers.push(offer);
}

/** the first use offered this frame, or null */
export function useOffered(): UseOffer | null {
  for (const offer of useOffers) {
    const use = offer();
    if (use) return use;
  }
  return null;
}

const clickTakers: (() => boolean)[] = [];
const pointClaims: ((x: number, y: number) => boolean)[] = [];
let objectThere: (x: number, y: number) => boolean = () => false;
let objectNear: () => number = () => Infinity;

/** how the village says how far off the object he's near is (m; Infinity: none), game/village.ts */
export function objectsNearBy(near: () => number): void {
  objectNear = near;
}

/** how far off the village's object he's near is (m): Bertram nearer than a mug he stands by keeps E his talk's */
export const objectNearAt = (): number => objectNear();

let objectAim: () => number = () => Infinity;

/** how the village says how much E's aim is on the object he's near (`aimScore` in game/useAim.ts; Infinity: none) */
export function objectsAimedBy(aim: () => number): void {
  objectAim = aim;
}

/** how much E's aim is on the village's object he's near (lower is more; Infinity: none): a partner in reach takes E
 *  from it only where the aim is more on him (ui/screens/inspect) */
export const objectAimedAt = (): number => objectAim();

/** how the village says whether one of its objects is at (`x`, `y`) on the page (game/village.ts) */
export function objectsPointedBy(at: (x: number, y: number) => boolean): void {
  objectThere = at;
}

/** whether one of the village's objects is at (`x`, `y`) on the page: the pointer on Bertram is his talk's, never a
 *  mug's he stands close to */
export const objectPointed = (x: number, y: number): boolean => objectThere(x, y);

/** `claim` asked whether a press at (`x`, `y`) on the page is its, before the village's objects hear it (the tavern's
 *  mug, drawn before Bertram: his talk took the click) */
export function claimPointWhen(claim: (x: number, y: number) => boolean): void {
  pointClaims.push(claim);
}

/** whether something registered claims a press at (`x`, `y`) */
export function pointClaimed(x: number, y: number): boolean {
  return pointClaims.some((claim) => claim(x, y));
}

/** `taker` asked each frame whether the left button's press was its (a mug clicked to take it), so a hero sat isn't got
 *  up by it (`Player.handleInput`) */
export function takeClickWhen(taker: () => boolean): void {
  clickTakers.push(taker);
}

/** whether the left button's press this frame was taken by something registered */
export function clickTaken(): boolean {
  return clickTakers.some((taker) => taker());
}
