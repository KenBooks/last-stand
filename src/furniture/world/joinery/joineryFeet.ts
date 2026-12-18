// The bill points down -X. Each foot opens in two fans, with the macaw and
// owl balancing two toes against two and the songbird and dove three against one.
import { LitMaterial, type Node } from '../../../engine/api/index.ts';
import { keepApart } from '../../../world/rooms';
import { bar, bead, cord, group, sides } from './joineryKit';

const horn = new LitMaterial({ color: 0x2b1e18, roughness: .68 });

export function toes(root: Node, mat: LitMaterial, width: number, r: number, paired = false) {
  for (const s of sides) {
    const foot = group(root, 0, 0, s * width);
    foot.name = s > 0 ? 'Outer foot' : 'Inner foot';
    const shin = group(foot, 0, 0, 0);
    shin.name = 'Shin';
    bar(shin, mat, r * .29, [0, 0, 0], [.006, .052, 0]);
    keepApart(shin, true);
    bead(foot, mat, 0, .001, 0, .32 * r).scale.z = 1.24;
    for (const t of sides) {
      const knuckle = group(foot, t * .76 * r, -.105 * r, 0);
      knuckle.name = t < 0 ? 'Fore toes' : 'Hind toes';
      const digits = paired ? [-.67, .67] : t < 0 ? [-1, 0, 1] : [0];
      for (const k of digits) {
        const z = k * r, x = t * r;
        const length = (t > 0 && !paired ? .73 : 1 - .16 * Math.abs(k)) * r;
        bar(foot, mat, .17 * r, [0, 0, .08 * z], [.76 * x, -.105 * r, .57 * z]);
        bead(knuckle, mat, 0, 0, .57 * z, .203 * r);
        cord(knuckle, mat, .164 * r, [[0, 0, .57 * z], [.22 * x, -.49 * length, .81 * z],
          [.3 * x, -.91 * length, .98 * z], [.28 * x, -1.37 * length, 1.11 * z]]);
        bead(knuckle, mat, .295 * x, -.92 * length, .98 * z, .184 * r);
        bead(knuckle, mat, .28 * x, -1.37 * length, 1.11 * z, .167 * r);
        cord(knuckle, horn, .087 * r, [[.28 * x, -1.37 * length, 1.11 * z],
          [.21 * x, -1.64 * length, 1.16 * z], [-.09 * x, -1.88 * length, 1.18 * z]]);
      }
      keepApart(knuckle, true);
    }
    keepApart(foot, true);
  }
}
