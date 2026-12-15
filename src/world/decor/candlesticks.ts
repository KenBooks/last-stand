// The Brass Candlesticks (data/decor.ts): a pair of candlesticks on one oval brass tray, each a turned baluster of brass
// (a domed foot, knops and a vase-shaped stem, a drip pan and a socket) with a taper new in it: wax, a black wick and a little
// ember of flame, one candle a finger shorter than the other.
import { relief } from '../decorRelief';
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** one stick's profile (radius, height over the tray): a domed foot, a knop, a vase's stem, a drip pan, a socket */
const STICK: readonly (readonly [number, number])[] = [
  [0, 0.004], [0.04, 0.004], [0.042, 0.01], [0.036, 0.018], [0.02, 0.03], [0.012, 0.042], [0.018, 0.05], [0.012, 0.058],
  [0.01, 0.075], [0.016, 0.092], [0.01, 0.108], [0.011, 0.126], [0.026, 0.13], [0.03, 0.134], [0.02, 0.138], [0.014, 0.142],
  [0.013, 0.16], [0.016, 0.166], [0.013, 0.172], [0, 0.172],
];

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the tray: a shallow oval of brass with a rolled rim)
  part(g, shapes.cylinder(1, 1, 0.01, 40).scale(0.145, 1, 0.07), F.brass, [0, 0.005, 0]);
  part(g, shapes.cylinder(1, 1, 0.004, 40).scale(0.138, 1, 0.064), F.gold, [0, 0.012, 0]);
  for (const [x, tall] of [[-0.075, 0.13], [0.075, 0.105]] as const) {
    const stick = new Node();
    stick.position.set(x, 0.01, 0);
    g.add(stick);
    part(stick, turned(STICK, 28), F.brass);
    ring(stick, 0.0165, 0.0022, F.gold, [0, 0.092, 0]);
    ring(stick, 0.04, 0.0022, F.gold, [0, 0.01, 0]);
    // (the taper in its socket: wax, a few runs down it, a black wick, the ember of a flame)
    part(stick, shapes.cylinder(0.0105, 0.0115, tall, 14), F.wax, [0, 0.17 + tall / 2 - 0.006, 0]);
    part(stick, shapes.sphere(0.0125, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1), F.wax, [0, 0.17 + tall - 0.006, 0]);
    for (const a of [0.8, 3.0, 4.6]) {
      part(stick, shapes.capsule(0.0028, 0.016 + (a % 1) * 0.012, 3, 6), F.wax,
        [Math.sin(a) * 0.0112, 0.17 + tall - 0.024, Math.cos(a) * 0.0112]);
    }
    part(stick, shapes.cylinder(0.0009, 0.0009, 0.012, 4), F.ebony, [0, 0.17 + tall + 0.003, 0]);
  }

  // Pierced brass handles curl back into the sockets. A leaf tips each thumb rest.
  for (const s of [-1, 1]) {
    const handle = relief(g, [75 * s, 14, 0]);
    handle.wire(F.gold, 3.2, [s * 14, 136, 0], [s * 32, 144, 0], [s * 48, 138, 0],
      [s * 54, 122, 0], [s * 48, 106, 0], [s * 15, 86, 0]);
    handle.leaf(F.gold, [s * 42, 144, 0], 6, 15, 3, -s * 0.8);
    handle.hoop(F.bronze, [0, 151, 0], 14, 2, true);
    handle.around(8, 24, 132, tip => {
      tip.leaf(F.gold, [0, 3, 0], 6, 11, 3);
      tip.bead(F.garnet, [0, 3, 3], 2.8);
    });
  }
  const tray = relief(g);
  tray.hoop(F.bronze, [0, 13, 0], 63, 1.6, true).scale.x = 2.16;
  tray.leaf(F.garnet, [0, 8, 69], 16, 6, 3);

  // Ivory trails run into the catch plates. The two flames lean into the same draught.
  for (const s of [-1, 1]) {
    const tip = relief(g, [75 * s, s < 0 ? 304 : 279, 0]);
    const fire = turned([[0, 0], [0.005, 0.003], [0.006, 0.008], [0.004, 0.015], [0, 0.026]], 10);
    part(tip.g, fire, F.amber, [0, 0.008, 0], [0, 0, -0.21]);
    tip.bead(F.wax, [1, 14, 4], 2.8, 5.5, 2.8);
    tip.around(6, 10, 0, (drip, i) => {
      const end = -(22 + ((i * 23 + 13 * s + 60) % 57));
      drip.scroll(F.wax, 2.2, [0, 1, 0], [2, -12, 1], [-1, end, 1]);
      drip.bead(F.wax, [-1, end, 1], 3.3, 5, 3.3);
    });
  }
  const bridge = relief(g, [0, 14, 0]);
  for (const s of [-1, 1]) {
    bridge.scroll(F.brass, 3.4, [s * 68, 57, 0], [s * 46, 48, 0], [s * 27, 28, 0], [0, 35, 0]);
    bridge.scroll(F.brass, 2, [s * 34, 33, 0], [s * 45, 16, 0], [s * 31, 13, 0], [s * 31, 22, 0]);
  }
  bridge.hoop(F.brass, [0, 21, 0], 17, 4);
  bridge.leaf(F.garnet, [0, 21, 0], 11, 17, 7);
}
