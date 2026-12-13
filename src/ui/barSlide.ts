// Follow the inventory panel's 350 ms ease on the UI clock, including while game time is frozen.
import { ease, now, reducedMotion } from './kit/motion';

interface Place {
  right: number; // width reserved beside the row, in screen pixels
  fit: number;
  clasp: number; // 0 for the diamond, 1 for the book button
  opacity: number;
}

export class BarSlide {
  private from: Place | null = null;
  private target: Place | null = null;
  private at = 0;
  private width = 0;
  private height = 0;

  private position(time: number): Place {
    const goal = this.target!;
    if (!this.from) return goal;
    const t = ease((time - this.at) / 0.35);
    if (t >= 1) {
      this.from = null;
      return goal;
    }
    const a = this.from;
    return {
      right: a.right + (goal.right - a.right) * t,
      fit: a.fit + (goal.fit - a.fit) * t,
      clasp: a.clasp + (goal.clasp - a.clasp) * t,
      opacity: a.opacity + (goal.opacity - a.opacity) * t,
    };
  }

  follow(aside: boolean, bag: boolean, room: number, fit: number, visible: boolean): Place {
    const right = aside ? innerWidth - room : 0;
    const clasp = bag ? 1 : 0;
    const opacity = visible ? 1 : 0;
    const old = this.target;
    const resized = this.width !== innerWidth || this.height !== innerHeight;
    this.width = innerWidth;
    this.height = innerHeight;
    const changed = !old || old.right !== right || old.fit !== fit || old.clasp !== clasp || old.opacity !== opacity;
    if (!changed && !resized && !this.from) return old;
    const time = now();
    if (resized || reducedMotion()) {
      this.from = null;
    } else if (old && (old.clasp !== clasp || (old.right > 0) !== (right > 0))) {
      // Sample before reversing. Changes to the room as layout settles can refine the destination.
      this.from = this.position(time);
      this.at = time;
    }
    if (changed) this.target = { right, fit, clasp, opacity };
    return this.position(time);
  }
}
