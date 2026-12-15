// Look at the board itself through both cameras. The panel can still be laying out when Top is selected.
import { Vec3 } from '../../../../src/engine/api/index.ts';
import { G } from '../../../../src/state';
import { BOARD, chessTable } from '../../../../src/world/chessTable';
import { shownBox } from '../../../../src/ui/kit/press';
import { readOpaque } from '../pixels';
import { caught, type Steps } from '../uiKit';
import type { Lab, Pictured } from '../lab';
import { closeChess, sitAtBoard } from './chess';

const offCentre = { name: 'off centre', what: 'shift the lens to the left' };
const flicker = { name: 'flicker', what: 'flash the tabletop' };
let topView: Pictured;
const point = (x: number, z: number, y = BOARD.thick + BOARD.inlay) => {
  const p = chessTable()!.board.localToWorld(new Vec3(x, y, z)).project(G.camera);
  return { x: (1 + p.x) * innerWidth / 2, y: (1 - p.y) * innerHeight / 2 };
};

function framing(view: string, canary: boolean) {
  const panel = shownBox(document.querySelector('#chess .ch-box')!);
  const right = innerWidth > innerHeight ? panel.left : innerWidth;
  const foot = innerWidth > innerHeight ? innerHeight : panel.top;
  const middle = point(0, 0);
  const edge = BOARD.sq * 4 + BOARD.frame;
  const corners = [-edge, edge].flatMap(x => [-edge, edge].map(z => point(x, z)));
  const extent = Math.max(...corners.map(p => p.x)) - middle.x;
  const expected = Math.min(innerWidth / 2, right - extent - innerHeight * 0.01);
  const error = Math.abs(middle.x - expected - (canary ? innerWidth / 4 : 0));
  const line = view + ' centre ' + middle.x.toFixed(1) + 'px, panel starts ' + right.toFixed(1) + 'px';
  const problems = [];
  if (error > innerHeight * 0.025) problems.push(line + ' off centre by ' + error.toFixed(1));
  if (corners.some(p => p.x < 0 || p.x > right || p.y < 0 || p.y > foot)) problems.push(view + ' board clipped');
  return { line, problems };
}

// Sample several short arcs beside the candle. A single patch halfway along
// the grain can miss the flash entirely. Use the far rim on narrow screens.
async function timber(lab: Lab, canary: boolean) {
  const width = Math.floor(Math.min(innerWidth, innerHeight) * 0.03);
  const points = [0.05, 0.12, 0.24, 0.34, 0.41, 0.49, 0.57]
    .map(a => point(-0.411 * Math.cos(a), 0.411 * Math.sin(a), 0));
  const visible = points.filter(p => p.x > width && p.y + width < innerHeight);
  if (!visible.length) visible.push(point(0, -0.411, 0));
  const left = Math.min(...visible.map(p => p.x)) - width / 2;
  const top = Math.min(...visible.map(p => p.y)) - width / 2;
  const area = { left, top, width: Math.max(...visible.map(p => p.x)) - left + width / 2,
    height: Math.max(...visible.map(p => p.y)) - top + width / 2 };
  if (left < 0 || top < 0 || top + area.height > innerHeight) throw new Error('No rim in view');
  const drawing = lab.drawing;
  let previous: ImageData | undefined, peak = 0, flashes = 0;
  try {
    for (let i = 0; i < 40; i++) {
      lab.drawing = false;
      await lab.step(2);
      lab.drawing = true;
      await lab.step(1);
      const frame = readOpaque(area);
      if (canary && i === 4) frame.data.fill(255);
      if (previous) for (const p of visible) {
        const size = Math.floor(width * frame.width / area.width);
        const x0 = Math.max(0, Math.floor((p.x - left - width / 2) * frame.width / area.width));
        const y0 = Math.max(0, Math.floor((p.y - top - width / 2) * frame.height / area.height));
        let delta = 0, changed = 0, count = 0;
        for (let y = y0; y < Math.min(frame.height, y0 + size); y++) {
          for (let x = x0; x < Math.min(frame.width, x0 + size); x++) {
            const k = 4 * (y * frame.width + x);
            const d = frame.data[k] - previous.data[k];
            delta += d;
            if (Math.abs(d) > 12) changed++;
            count++;
          }
        }
        peak = Math.max(peak, Math.abs(delta) / count);
        flashes = Math.max(flashes, 100 * changed / count);
      }
      previous = frame;
    }
  } finally {
    lab.drawing = drawing;
  }
  return { line: 'Rim peak brightness change ' + peak.toFixed(2) + ', jumps ' + flashes.toFixed(2) + '%',
    problems: peak > 3 || flashes > 6 ? ['Table flicker'] : [] };
}

let overhead: ReturnType<typeof framing>;
const STATE: Steps = {
  order: 278,
  async open(lab) {
    await sitAtBoard(lab);
    if (!document.querySelector('#chess [data-view="seat"].on')) throw new Error('Chess did not open at Seat');
    document.querySelector<HTMLElement>('#chess [data-view="top"]')!.click();
    await lab.step(90);
    overhead = framing('Top', false);
    topView = await lab.screen('chessTop');
    document.querySelector<HTMLElement>('#chess [data-view="seat"]')!.click();
    await lab.step(90);
  },
  pictures: async () => [topView],
  async check(canary, lab) {
    const results = [overhead, framing('Seat', canary), await timber(lab, canary)];
    return { lines: results.map(r => r.line), problems: results.flatMap(r => r.problems) };
  },
  close: closeChess,
  canary: caught(offCentre, flicker),
};
export default STATE;
