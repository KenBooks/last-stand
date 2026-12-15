// The Usual. A single move from the counter to Bertram's face as he sizes up the new regular.
// His rounds continue even when another player has called him away from the bar.
import { stageCamera, type Shot } from '../../../core/renderer';
import { BAR, KEEPER_SPOT, KEEPER_WELCOME } from '../../../data/tavern';
import { Vec3 } from '../../../engine/api/index.ts';
import { G } from '../../../state';
import { clamp, smooth } from '../../../util';
import { keeperTalk } from '../../../world/tavernKeeper';

const { lines, end } = KEEPER_WELCOME;
const ease = (t: number, from: number, to: number): number => smooth(clamp((t - from) / (to - from), 0, 1));

/** Start only inside the built tavern. The caller owns the talk and can end the shot on any way out. */
export function welcomeKeeper(caption: HTMLElement) {
  const room = G.arena.rooms?.tavern;
  const keeper = room?.keeper?.();
  if (!room || !keeper || G.arena.room !== 'tavern') return null;
  const hero = G.player, idle = hero.idle, shown = hero.obj.visible;
  hero.show(false);
  hero.idle = true;
  hero.vel.set(0, 0, 0);
  hero.walkTo = null;
  const started = G.time;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const world = (x: number, y: number, z: number): Vec3 => room.group.localToWorld(new Vec3(x, y, z));
  const atBar = world(KEEPER_SPOT.x, 0, KEEPER_SPOT.z);
  const counter = world(BAR.x, BAR.top, KEEPER_SPOT.z);
  const wide = world(2.54, 1.53, -0.06);
  const close = world(3.42, 1.63, -0.79);
  const middle = world(0, 1.85, 0.7);
  const here = new Vec3();
  const shot: Shot = { pos: new Vec3(), look: new Vec3(), fov: 42 };
  const gaze = new Vec3();
  let line = -1;
  const words = document.createElement('p');
  caption.replaceChildren(words);

  return {
    done(): boolean {
      const t = G.time - started;
      if (t >= end) return true;
      const first = line < 0;
      if (line + 1 < lines.length && t >= lines[line + 1].at) words.textContent = lines[++line].words;

      // When he's on his way back, frame him from the room's centre, never through the back wall.
      keeper.root.getWorldPosition(here);
      const near = 1 - ease(here.distanceTo(atBar), 0.15, 2.3);
      const push = still ? 0.55 : ease(t, 0.25, lines[2].at + 0.7);
      shot.pos.lerpVectors(wide, close, push);
      shot.pos.lerp(middle, 1 - near);
      shot.look.copy(here);
      shot.look.y += 1.4 + push * 0.18;
      shot.fov = 42 - near * push * 12;
      if (first) stageCamera(shot, true);

      // Lift his gaze from the cloth, look the guest up and down, then nod on “three visits”.
      keeperTalk.welcome = gaze.lerpVectors(counter, shot.pos, ease(t, 0, 0.75));
      gaze.y += 0.19 * ease(t, 0, 0.8);
      gaze.z += 0.36 * (ease(t, 1.1, 1.65) - ease(t, 1.7, 2.45));
      gaze.y -= 0.95 * (ease(t, 1.05, 1.62) - ease(t, 1.72, 2.25));
      gaze.y -= 0.48 * (ease(t, 4.15, 4.43) - ease(t, 4.43, 4.9));
      return false;
    },
    end(): void {
      keeperTalk.welcome = null;
      stageCamera(null, true);
      hero.show(shown);
      hero.idle = idle;
    },
  };
}
