// The GPU's frame by its parts while the window is dragged (`lab resize --drag --parts`): the engine breaks each frame
// down as it draws it (Bulwark's gpu/parts.rs: every pass stamped, the scene a pass for each run of its draws of one
// kind), and each breakdown come back is taken as the frames are stepped, the still frames' apart from the drag's.
// A run's dragged frames waited 70 to 200 ms for the GPU on the lent 4080 once the drag's first fitting had come,
// the village's 12 to 27, and nothing the page sent said why (#1236).
import { RUST } from '../../../src/engine';

/** a part listed from this many ms (the median of its frames) */
const LISTED_FROM = 0.2;
/** the parts listed a place, the most first */
const LISTED_MOST = 8;

/** The engine's breakdown as the bridge gives it. */
interface Breakdowns {
  setBreakdown(on: boolean): void;
  breakdownNames(): string[];
  breakdown(): { ms: number[]; reads: number };
}

const medianOf = (values: number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/** The breakdowns taken while frames are stepped, each under the stretch it was taken in (still, dragged). */
export class DragParts {
  private readonly levels: Breakdowns;
  private readonly names: string[];
  private readonly taken = new Map<string, number[][]>();
  private reads = 0;

  /** Breaking down begins. Throws where the engine has no breakdown to give. */
  constructor() {
    const levels = RUST.bridge?.levels as Breakdowns | undefined;
    if (!levels) throw new Error('lab: resize --drag --parts: the engine gives no breakdown here');
    this.levels = levels;
    this.names = levels.breakdownNames();
    levels.setBreakdown(true);
    this.reads = levels.breakdown().reads;
  }

  /** The breakdown come back since the last take, if one has, kept under `stretch`. */
  take(stretch: string): void {
    const now = this.levels.breakdown();
    if (now.reads === this.reads) return;
    this.reads = now.reads;
    const frames = this.taken.get(stretch) ?? [];
    frames.push(now.ms);
    this.taken.set(stretch, frames);
  }

  /** Breaking down ends. */
  stop(): void {
    this.levels.setBreakdown(false);
  }

  /** A stretch's parts, each its median over the frames broken down, the most first. */
  lines(place: string, stretch: string): string[] {
    const frames = this.taken.get(stretch) ?? [];
    if (!frames.length) return [`${place}, ${stretch}: no frame broken down came back`];
    const parts = this.names.map((name, at) => ({ name, ms: medianOf(frames.map((frame) => frame[at] ?? 0)) }));
    const sum = parts.reduce((all, part) => all + part.ms, 0);
    const listed = parts.filter((part) => part.ms >= LISTED_FROM).sort((one, other) => other.ms - one.ms)
      .slice(0, LISTED_MOST);
    const named = listed.map((part) => `${part.name} ${part.ms.toFixed(1)}`).join(', ');
    return [`${place}, ${stretch}, the GPU's frame by its parts (${frames.length} frames): ${sum.toFixed(1)} ms; `
      + named];
  }
}
