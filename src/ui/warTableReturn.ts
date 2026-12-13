// The arena and the Homestead occupy different scenes. Cover the cut between them so the
// returning camera never travels through a wall. The veil is drawn above both HUDs.
import { G } from '../state';
import { smooth } from '../util';
import { reducedMotion } from './kit/motion';
import { layer, LAYERS, Panel } from './kit/panel';

const OUT = 0.38, IN = 0.8;
let veil: Panel | null = null;
let swap: (() => void) | null = null;
let elapsed = 0;

/** Opacity of the actual cover, including the frame in which the room changes. */
export const tableCover = (): number => veil?.opacity ?? 0;

export function returnToTable(enter: () => void): void {
  if (swap) return;
  if (reducedMotion()) { enter(); return; }
  const battle = G.run;
  veil ??= new Panel(layer(LAYERS.drag + 1), { position: 'absolute', inset: 0 }, { fill: '#090704', opacity: 0 });
  elapsed = 0;
  swap = () => { if (battle === G.run && G.mode === 'run') enter(); };
}

/** Hold the departing fight during the fade. The room resumes under full cover, then comes into view. */
export function stepTableReturn(dt: number): boolean {
  if (!veil) return false;
  elapsed += dt;
  if (swap) {
    veil.look({ opacity: smooth(Math.min(1, elapsed / OUT)) });
    if (elapsed < OUT) return true;
    const enter = swap;
    swap = null;
    elapsed = 0;
    enter();
  } else if (elapsed < IN && G.mode === 'menu') {
    veil.look({ opacity: 1 - smooth(elapsed / IN) });
  } else {
    veil.remove();
    veil = null;
  }
  return false;
}
