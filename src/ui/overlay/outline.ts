// Outlines round things on screen (the foes a held skill would strike, the seat E would sit him on, a partner hidden
// behind a house), drawn by the engine (engine/outlined.ts, Bulwark's gpu/outline.rs): in front of everything (they
// show through a pillar or a crowd), under the world's labels, each in a style of its own, so the player's choice,
// the mist's shooters and the hidden partners show at once. The page names what's outlined (an object whole, one
// instance of an instanced mesh, or a crowd's member: a foe drawn by its kind's one pose-banked draw, with no rig of
// its own) and the engine finds where on the screen it is.
import { Color, LinearSRGBColorSpace, type Mesh, type Node } from '../../engine/api/index.ts';
import { G } from '../../state';
import { uiScales } from '../scale';
import { crowdMembers, outlineForEngine, type OutlineAsked, type OutlinedMesh } from '../../engine/outlined';
import { partyOutlineLook } from './partyOutline';

/** the outline's width, and its soft glow's past it (px of the UI's reference layout, at the HUD's scale) */
const WIDTH = 2.5;
const GLOW = 3.5;
/** the engine's style for each outline: the player's choice, the mist's shooters, the partners hidden */
const STYLE = { chosen: 0, shooters: 1, party: 2 } as const;

/** What an outline goes round: an object and every mesh under it, one instance of an instanced mesh, or a crowd's
 *  member by the id the crowd knows it by (`root` then stands for it: what `outlinedLook` names). */
export interface OutlineTarget {
  root: Node;
  instance?: number;
  crowd?: number;
}

/** An object outlined whole, or a target. */
type Outlinable = Node | OutlineTarget;

/** What's outlined: its targets, what they were given as (kept as they are while it's given again), the colour (as
 *  the screen shows it), and how strongly (0 to 1). */
interface Outlined {
  targets: OutlineTarget[];
  given: unknown;
  color: Color;
  strength: number;
}
let selection: Outlined | null = null;

/** Whether a target is still there to outline: in the world, or a crowd's member. */
const there = (target: OutlineTarget): boolean => target.crowd !== undefined || !!target.root.parent;
const allThere = (look: Outlined | null): look is Outlined => !!look && look.targets.every(there);

// Mist can cover even a fully visible model: its shooters are outlined in a style of their own beside the player's
// choice, so aiming a skill doesn't erase the warning.
const firing: OutlineTarget[] = [];
const warning: Outlined = { targets: firing, given: firing, color: new Color().setHex(0xffb65a, LinearSRGBColorSpace), strength: 0.9 };
export function outlineShooters(roots: readonly Node[]): void {
  for (let i = 0; i < roots.length; i++) {
    if (firing[i]?.root !== roots[i]) firing[i] = { root: roots[i] };
  }
  firing.length = roots.length;
}

const targetOf = (what: Outlinable): OutlineTarget =>
  ((what as Node).isNode ? { root: what as Node } : what as OutlineTarget);

/** `what`'s solid meshes outlined in `color` at `strength` (0 to 1), from now until it's changed; null: nothing.
 *  Given the same object or list each frame, nothing is made again. */
export function outline(what: Outlinable | readonly Outlinable[] | null, color = 0xff3030, strength = 1): void {
  const many = Array.isArray(what);
  if (!what || strength <= 0 || (many && !what.length)) {
    selection = null;
    return;
  }
  if (selection?.given !== what) {
    const targets = many ? (what as readonly Outlinable[]).map(targetOf) : [targetOf(what as Outlinable)];
    selection = { targets, given: what, color: new Color(), strength };
  }
  selection.color.setHex(color, LinearSRGBColorSpace);
  selection.strength = Math.min(1, strength);
}

/** What's outlined now, the player's choice first, else the mist's shooters: its first target's root, its colour (as
 *  a hex) and how strongly, if anything (tools/lab measures it). */
export function outlinedLook(): { root: Node; color: number; strength: number } | null {
  const look = selection ?? (firing.length ? warning : null);
  if (!look) return null;
  const root = look.targets[0].root;
  return { root, color: look.color.getHex(LinearSRGBColorSpace), strength: look.strength };
}

/** Whether `object` and every one of its parents up to the scene is shown. */
function shownUp(object: Node): boolean {
  for (let at: Node | null = object; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/** What was handed to the engine last frame (tools/lab reads it): how many things in all, and of them nodes,
 *  instances and a crowd's members. */
interface Sent { meshes: number; nodes: number; instances: number; crowd: number }
let sent: Sent | null = null;
export const outlineSent = () => sent;

/** Whether anything is outlined now. */
export function outlineShown(): boolean {
  return allThere(selection) || firing.length > 0;
}

/** `look` as the engine's style `style` asks it: its nodes shown, its instances, its crowd's members named
 *  (`crowdMembers`), its line and glow `px` screen pixels a pixel of the UI's reference layout. */
function askOf(look: Outlined, style: number, px: number, counted: Sent): OutlineAsked {
  const nodes: Node[] = [];
  const instances: OutlinedMesh[] = [];
  for (const target of look.targets) {
    if (target.crowd !== undefined) crowdMembers.set(target.crowd, style);
    else if (target.instance !== undefined) instances.push({ mesh: target.root as Mesh, instance: target.instance });
    else if (shownUp(target.root)) nodes.push(target.root);
  }
  const crowd = look.targets.length - nodes.length - instances.length;
  counted.nodes += nodes.length;
  counted.instances += instances.length;
  counted.crowd += crowd;
  counted.meshes += look.targets.length;
  return { nodes, instances, color: look.color, strength: look.strength, line: WIDTH * px, glow: (WIDTH + GLOW) * px };
}

/** What's outlined handed to the engine for its next frame, a style each (none where `shown` is false: photo mode,
 *  the free camera's World labels off). */
export function sendOutline(shown: boolean): void {
  crowdMembers.clear();
  const px = uiScales.hud * G.renderer.getPixelRatio();
  const counted: Sent = { meshes: 0, nodes: 0, instances: 0, crowd: 0 };
  const chosen = shown && allThere(selection) ? selection : null;
  const shooters = shown && firing.length && allThere(warning) ? warning : null;
  const party = shown ? partyOutlineLook() : null;
  const looks: [number, Outlined | null][] = [[STYLE.chosen, chosen], [STYLE.shooters, shooters],
    [STYLE.party, allThere(party) ? party : null]];
  for (const [style, look] of looks) outlineForEngine(style, look ? askOf(look, style, px, counted) : null);
  sent = counted.meshes ? counted : null;
}

/** The outline's warm-up at load: none (the engine makes its pipelines as it starts). Kept for the warm-ups that
 *  ask it, `roots` one of every foe and every biome's seats. */
export async function warmOutline(_roots: readonly Outlinable[],
  _options: { edge?: boolean; pause?: () => Promise<void>; sliceMs?: number } = {}): Promise<void> {}

/** The outline's compiles for `roots`: none, as `warmOutline` says; no materials to wait for. */
export function compileOutline(_roots: readonly Outlinable[], _options: { edge?: boolean } = {}): Set<never> {
  return new Set();
}
