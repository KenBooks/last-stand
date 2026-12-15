// The Amulet under Glass (data/decor.ts; one of the goods on Odo's display table, from play: "its items should be buyable
// curios too"): a sapphire in a gold oval, a twisted gold rope round it and a bail at its head, suspended over a plump
// velvet cushion, its chain of links laid round the cushion's crown; a glass cloche over it with a turned knob, its rim
// in a brass ring let into a moulded walnut base. Its fine gold is satin (jewelKit.ts): polished, its rope of eighteen
// beads and its forty links bloomed in the fire as fairy lights, as the sapphire ring's did (from play, Kenneth's).
import { jewel } from '../decorJewel';
import { relief } from '../decorRelief';
import { LitMaterial, Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, setStone, turned } from '../decorKit';
import { rope, satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

/** the base's top, the cushion's radius and squash, the cloche's rim radius and height (m) */
const BASE = 0.024;
const CUSHION = { r: 0.058, squash: 0.36 };
const CLOCHE = { r: 0.074, high: 0.19, wall: 0.0025 };
// Both walls catch the firelight. Keep the sapphire readable through the two layers.
const clear = new LitMaterial({ color: 0xc7e3ff, roughness: 0.12, transparent: true,
  opacity: 0.048, depthWrite: false, envMapIntensity: 0.8 });
/** the chain: its links' count, the loop's radius round the cushion's middle and how far back its middle lies */
const CHAIN = { links: 40, loop: 0.036, back: 0.008 };

/** The cushion's top's height over its middle at (x, z) (its squashed sphere). */
const cushionAt = (x: number, z: number): number =>
  CUSHION.r * CUSHION.squash * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / (CUSHION.r * CUSHION.r)));

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const fine = satinMetals().gold;
  // (the base: a moulded walnut disc, a cove under its lip, a brass ring its cloche stands in)
  part(g, turned([[0, 0], [0.088, 0], [0.09, 0.004], [0.086, 0.008], [0.082, 0.012], [0.084, 0.018], [0.08, BASE],
    [0, BASE]], 40), F.walnut);
  ring(g, CLOCHE.r, 0.003, F.brass, [0, BASE + 0.0015, 0], [0, 0], 48);
  // (the cushion, plump and squashed, its seam piped in gold cord, four tassels at its corners)
  const middle = BASE + CUSHION.r * CUSHION.squash * 0.92;
  part(g, shapes.sphere(CUSHION.r, 24, 14).scale(1, CUSHION.squash, 1), F.velvetBlue, [0, middle, 0]);
  ring(g, CUSHION.r * 0.995, 0.0022, F.gold, [0, middle, 0], [0, 0], 40);
  for (let k = 0; k < 4; k++) {
    const angle = Math.PI / 4 + k * Math.PI / 2;
    const at: [number, number, number] = [Math.sin(angle) * CUSHION.r * 0.97, middle - 0.004, Math.cos(angle) * CUSHION.r * 0.97];
    part(g, shapes.sphere(0.0042, 8, 6), F.gold, at);
    part(g, shapes.cone(0.0038, 0.012, 8), F.gold, [at[0], at[1] - 0.008, at[2]], [Math.PI, 0, 0]);
  }

  // (the chain: links round a loop on the cushion's crown, each a little ring turned along the loop, every other one on
  // its edge)
  const link = shapes.torus(0.0034, 0.0008, 5, 10);
  for (let k = 0; k < CHAIN.links; k++) {
    const angle = (k / CHAIN.links) * Math.PI * 2;
    const x = Math.sin(angle) * CHAIN.loop, z = -CHAIN.back + Math.cos(angle) * CHAIN.loop * 0.9;
    const mesh = part(g, link, fine, [x, middle + cushionAt(x, z) + 0.0009, z]);
    const along = new Vec3(Math.cos(angle), 0, -Math.sin(angle) * 0.9).normalize();
    mesh.quaternion.copy(new Quat().setFromUnitVectors(new Vec3(1, 0, 0), along));
    if (k % 2) mesh.quaternion.multiply(new Quat().setFromAxisAngle(new Vec3(1, 0, 0), Math.PI / 2));
  }
  // (the pendant: raised above the cushion, its oval frame, a back plate, a rope of beads
  // round it, the stone set facing out, a bail and a little drop under it)
  const pendant = new Node();
  const front = -CHAIN.back + CHAIN.loop * 0.9;
  pendant.position.set(0, 0.108, front);
  pendant.rotation.x = -0.19;
  g.add(pendant);
  const oval = new Node();
  oval.scale.set(1, 1.25, 1);
  pendant.add(oval);
  part(oval, shapes.cylinder(0.019, 0.019, 0.003, 28).rotateX(Math.PI / 2), fine, [0, 0, -0.0025]);
  part(oval, shapes.torus(0.0195, 0.0026, 8, 32), fine);
  part(oval, rope(0.0232, 0.0026).rotateX(Math.PI / 2), fine, [0, 0, 0.0004]);
  part(oval, jewel(18, [0.025, 0.16, 0.9], 12), F.crystal, [0, 0, 0.003], [Math.PI / 2, 0, 0]);
  part(pendant, shapes.torus(0.0045, 0.0013, 6, 14), fine, [0, 0.0305, -0.0005], [0, Math.PI / 2, 0]);
  part(pendant, shapes.sphere(0.003, 8, 6), fine, [0, -0.0285, 0]);
  setStone(pendant, 0.0042, new Vec3(0, -0.0345, 0.0005), new Vec3(0, -0.4, 1), F.sapphire, fine);
  // (the cloche: a shell of glass, its wall's two faces round a rounded rim, a shoulder, a neck and a turned knob)
  const { r, high, wall } = CLOCHE;
  const outside: [number, number][] = [[r, 0], [r, high * 0.55], [r * 0.95, high * 0.7], [r * 0.8, high * 0.82],
    [r * 0.55, high * 0.92], [r * 0.25, high * 0.98], [0, high]];
  const inside = outside.map(([x, y]) => [Math.max(0, x - wall), Math.min(y, high - wall)] as [number, number]).reverse();
  part(g, turned([...inside, ...outside], 40), clear, [0, BASE, 0]).castShadow = false;
  part(g, turned([[0, 0], [0.009, 0], [0.006, 0.006], [0.006, 0.01], [0.012, 0.016], [0.011, 0.022], [0.006, 0.026],
    [0, 0.027]], 18), F.glass, [0, BASE + high - 0.001, 0]);

  // Gilded ribs leave the sightline to the raised pendant open.
  const casework = relief(g);
  casework.hoop(F.gold, [0, 12, 0], 82, 2, true);
  casework.hoop(F.gold, [0, 214, 0], 12, 2, true);
  casework.bead(F.sapphire, [0, 228, 0], 10, 14, 10);
  casework.around(4, 74, 25, rib => {
    rib.wire(F.brass, 1.7, [0, 0, 0], [0, 104, 0], [0, 133, -4], [0, 156, -15],
      [0, 175, -33], [0, 187, -55], [0, 189, -63]);
    rib.leaf(F.gold, [0, 13, 0], 6, 16, 3);
    rib.bead(F.sapphire, [0, 9, 2], 3);
  }, Math.PI / 4);
  const halo = relief(oval);
  for (const s of [-1, 1]) {
    halo.leaf(fine, [s * 21, 0, 1], 6, 9, 2);
    halo.bead(F.pearl, [s * 22, 0, 3], 3);
  }

  // Suspend the jewel between two high swan-neck hooks, with the rest of the chain on the velvet.
  for (const s of [-1, 1]) {
    casework.scroll(fine, 2.4, [s * 23, 44, -8], [s * 42, 93, -13], [s * 39, 151, -4],
      [s * 14, 171, 9], [s * 7, 159, 15], [s * 17, 156, 15]);
    casework.scroll(fine, 1.25, [s * 15, 157, 15], [s * 23, 147, 18], [s * 36, 150, -3]);
    for (let i = 0; i <= 7; i++) {
      const u = i / 7;
      const link = casework.hoop(fine, [s * (15 - 14 * u), 157 - 17 * u, 15 + 12 * u], 2.65, 0.72);
      link.rotation.set(-0.62, i % 2 ? 1 : 0, -s * 0.65);
    }
    casework.bead(F.pearl, [s * 42, 108, -12], 4.6);
  }
  casework.around(12, 82, 17, setting => {
    setting.leaf(fine, [0, 0, 1], 10, 5, 2.3);
    setting.bead(F.sapphire, [0, 0, 3], 3);
  });
}
