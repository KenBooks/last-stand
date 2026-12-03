// Which input a pointer event says is in hand, for touch mode (`ui/touch.ts`): a finger's press puts the page in it,
// the mouse's press or move takes it out. A pen's says nothing (it hovers and points as a mouse does), and nor does a
// mouse event that echoes a finger's tap: on a touch screen the system may send a mouse move or press where the finger
// was, just after it lifts, and the page went out of touch mode and back on every tap (from play, watching a duel:
// "switching between mobile buttons and pc mode" as he used the watching bar). Pure: unit-tested in
// `tools/lab/test/pointerMode.test.mjs`.

/** A pointer event as the rules read it: its type, kind, place (css px), time (ms) and whether it moved. */
export interface PointerSeen {
  type: string;
  kind: 'down' | 'up' | 'move';
  x: number;
  y: number;
  time: number;
  moved: boolean;
}

/** how long after a finger's last event, and how near its place, a mouse event is its echo (ms, css px) */
export const ECHO_MS = 1000;
export const ECHO_PX = 24;

/** Where and when a finger last touched, if it has. */
interface Touched {
  x: number;
  y: number;
  time: number;
}

/** The rules, with the finger's last place to tell an echo by. */
export class PointerMode {
  private touched: Touched | null = null;

  /** Whether the event says touch (true), the mouse (false), or nothing about the input in hand (null). */
  judge(seen: PointerSeen): boolean | null {
    if (seen.type === 'touch') {
      this.touched = { x: seen.x, y: seen.y, time: seen.time };
      return seen.kind === 'down' ? true : null;
    }
    if (seen.type !== 'mouse' || this.echoes(seen)) return null;
    if (seen.kind === 'down') return false;
    return seen.kind === 'move' && seen.moved ? false : null;
  }

  /** Whether a mouse event is a finger's echo: soon after its last event, where it was. */
  private echoes(seen: PointerSeen): boolean {
    const touched = this.touched;
    if (!touched || seen.time - touched.time > ECHO_MS) return false;
    return Math.hypot(seen.x - touched.x, seen.y - touched.y) <= ECHO_PX;
  }
}
