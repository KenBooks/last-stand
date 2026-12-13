// The arena and the Homestead occupy different scenes. Cover the cut between them so the
// camera never travels through a wall. The veil is drawn above both HUDs.
import { G } from '../state';
import { smooth } from '../util';
import { reducedMotion } from './kit/motion';
import { layer, LAYERS, Panel } from './kit/panel';

const OUT = 0.38, IN = 0.8;
let veil: Panel | null = null;
let swap: (() => void) | null = null;
let elapsed = 0;
let destination: 'menu' | 'run' = 'menu';

/** Opacity of the actual cover, including the frame in which the room changes. */
export const tableCover = (): number => veil?.opacity ?? 0;

/** Keep the first countdown whole while the arena comes into view. */
export const revealingBattle = (): boolean => !!veil && !swap && destination === 'run';

export function tableTransition(enter: () => void): void {
  if (swap) return;
  if (reducedMotion()) { enter(); return; }
  const source = G.mode, battle = G.run;
  // Reversing during the reveal starts at the same opacity (smooth is symmetric).
  elapsed = veil ? OUT * (1 - elapsed / IN) : 0;
  veil ??= new Panel(layer(LAYERS.drag + 1), { position: 'absolute', inset: 0 }, { fill: '#090704', opacity: 0 });
  veil.look({ hits: true });
  swap = () => { if (battle === G.run && G.mode === source) enter(); };
}

/** Hold the departing scene. Resume under full cover so the new camera settles before it is seen. */
export function stepTableTransition(dt: number): boolean {
  if (!veil) return false;
  elapsed += dt;
  if (swap) {
    veil.look({ opacity: smooth(Math.min(1, elapsed / OUT)) });
    if (elapsed < OUT) return true;
    const enter = swap;
    swap = null;
    elapsed = 0;
    enter();
    // A guest may have lost the host while joining. Reveal whichever scene is still current.
    destination = G.mode;
    veil.look({ hits: false });
  } else if (elapsed < IN && G.mode === destination) {
    veil.look({ opacity: 1 - smooth(elapsed / IN) });
  } else {
    veil.remove();
    veil = null;
  }
  return false;
}
