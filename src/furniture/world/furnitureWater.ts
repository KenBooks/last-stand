// The engine owns the water effects on the page. The furniture worker sends
// the same named surfaces as the fallback builder and the showroom.
import { Mesh, type Material, type Node } from '../../engine/api/index.ts';
import { rustLook } from '../../engine/custom';
import { causticsLook, fallingLook, waterLook } from '../../engine/looks/water';

export function waterSurface(m: Material): void {
  switch (m.userData.fountain) {
    case 'pool': rustLook(m, waterLook({ value: .55 }, { rough: .13, shine: .36 })); break;
    case 'floor': rustLook(m, causticsLook({ value: 1.38 })); break;
    case 'flow': rustLook(m, fallingLook({ value: .55 }, 2.75)); break;
  }
}

export function fountainWater(root: Node): void {
  root.traverse(node => {
    if (!(node instanceof Mesh)) return;
    if (Array.isArray(node.material)) node.material.forEach(waterSurface);
    else waterSurface(node.material);
  });
}
