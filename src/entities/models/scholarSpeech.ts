// A temporary lower-face deformation for the key handoff. Move the lip rolls apart
// at their painted seam, ease the chin back and down, and round the lips for vowels.
import { LitMaterial, Mesh, Vec3 } from '../../engine/api';
import { sphere } from '../../engine/api/shapes';
import { clamp, smooth } from '../../util';
import { faceY, FACES, mouthY } from './face';
import { HEAD_MM, HERO_HEADS, type Head } from './head';

export function speakingFace(head: Head) {
  const rest = head.face.geometry, skin = rest.clone();
  const fixed = rest.attributes.position, moving = skin.attributes.position;
  const shape = FACES[HERO_HEADS.mage.who];
  const beard = head.group.children.filter(node => node.name.startsWith('scholar beard'));
  const points: { i: number; drop: number; back: number; narrow: number; forward: number }[] = [];
  const mm = HEAD_MM;
  for (let i = 0; i < fixed.count; i++) {
    const x = fixed.getX(i) / mm, y = fixed.getY(i) / mm, z = fixed.getZ(i) / mm + 5;
    if (z < 44 || y > 77 || Math.abs(x) > 56) continue;
    const h = faceY(y, shape) - mouthY(Math.abs(x));
    const lip = smooth(clamp(1 - Math.abs(x) / 30, 0, 1)) * smooth(clamp(1 - Math.abs(h) / 18, 0, 1));
    const jaw = smooth(clamp((z - 44) / 46, 0, 1)) * smooth(clamp((56 - Math.abs(x)) / 25, 0, 1))
      * smooth(clamp((1 - h) / 2, 0, 1));
    const cheek = smooth(clamp((32 - Math.abs(x)) / 16, 0, 1)) * smooth(clamp((h + 21) / 15, 0, 1));
    const drop = jaw * (4.8 + 5.8 * cheek) - 1.6 * lip * (1 - jaw);
    const cleft = 5 * lip * smooth(clamp(1 - Math.abs(h) / 3, 0, 1));
    points.push({ i, drop, back: jaw * 1.7 + cleft, narrow: x * lip * 0.6, forward: lip * 4 });
  }
  // The original face is a continuous skin. Recess a curved, dark interior
  // between the lip rolls so the stretched seam reads as a real opening.
  const inside = new Mesh(sphere(1, 20, 10), new LitMaterial({ color: 0x240e10, roughness: 1 }));
  const pos = inside.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) - 1.5 * pos.getX(i) ** 2);
  const seam = mouthY(0) + (shape.mouthUp ?? 0), depth = head.midZ(seam) - 5;
  inside.visible = false;
  inside.name = 'Hollis mouth';
  head.group.add(inside);
  head.face.geometry = skin;
  let last = 0, width = 0;
  function pose(open: number, round: number): void {
    if (open === last && width === round) return;
    last = open;
    width = round;
    for (const { i, drop, back, narrow, forward } of points) {
      moving.setXYZ(i, fixed.getX(i) - narrow * round * mm, fixed.getY(i) - drop * open * mm,
        fixed.getZ(i) + (forward * round - back * open) * mm);
    }
    moving.needsUpdate = true;
    inside.visible = open > 0.06;
    inside.scale.set((17 - 8 * round) * mm, (0.3 + 5.2 * open) * mm, 3 * mm);
    inside.position.set(0, (seam - 4.1 * open) * mm, (depth - 1.6 + 3.1 * round) * mm);
    for (const mesh of beard) {
      mesh.position.y = -4.5 * open * mm;
      mesh.position.z = -1.3 * open * mm;
    }
  }
  return {
    pose,
    centre: () => head.group.localToWorld(new Vec3(0, 0.085, 0.082)),
    stop() {
      pose(0, 0);
      head.face.geometry = rest;
      skin.dispose();
      head.group.remove(inside);
      inside.geometry.dispose();
      inside.material.dispose();
    },
  };
}
