// The Stag of Ash's trophy as it runs, on the page (#1506): its builder (world/trophies/stag.ts, which a worker may
// run) lays its flames' mesh; here its tongues sway and stretch a frame, and its antlers shed smoke, embers and ash at
// a random tine, a little at a time, as the boss's do (entities/stag.ts): the particle pools are the page's.
import { Vec3, type Mesh, type Node } from '../../../engine/api/index.ts';
import { col, particles } from '../../../fx/particles';
import { mulberry } from '../../../util';
import type { TrophyLife } from '../../trophyKit';
import { flamesLife, SHED, STAG_FLAMES, stagTips, stagTongues } from '../stag';

/** The Stag's trophy `trophy` alive: its flames swaying and its antlers shedding. */
export function live(trophy: Node): TrophyLife {
  const flames = trophy.getObjectByName(STAG_FLAMES) as Mesh | null;
  if (!flames) throw new Error('the Stag of Ash\'s trophy has no flames');
  const tips = stagTips();
  const sway = flamesLife(flames, stagTongues(tips));
  const shed = shedding(trophy, tips, mulberry(67));
  return (dt, t) => {
    sway(dt, t);
    shed(dt, t);
  };
}

/** What its antlers shed, a little at a time at a random tine: smoke trailing up, an ember floating up and out as
 *  the boss's do (entities/stag.ts, its frame's), and a flake of grey ash drifting down. */
function shedding(g: Node, tips: Vec3[], rng: () => number): TrophyLife {
  const due = { smoke: 0, ember: SHED.ember / 2, ash: SHED.ash / 3 };
  const at = new Vec3();
  const tipNow = (): Vec3 => g.localToWorld(at.copy(tips[Math.floor(rng() * tips.length)]));
  const smoke = col(0x231c18), ember = col(0xffa040, 3), emberEnd = col(0xff3010, 1.2), ash = col(0x9a9088);
  return (dt) => {
    due.smoke -= dt;
    due.ember -= dt;
    due.ash -= dt;
    if (due.smoke <= 0) {
      due.smoke += SHED.smoke;
      const p = tipNow();
      particles.smoke.spawn({ x: p.x, y: p.y + 0.04, z: p.z, vx: (rng() - 0.5) * 0.05, vy: 0.2, vz: (rng() - 0.5) * 0.05,
        life: 1.6, size: 0.1, sizeEnd: 0.32, color: smoke, alpha: 0.3, gravity: -0.05, drag: 0.4 });
    }
    if (due.ember <= 0) {
      due.ember += SHED.ember * (0.6 + rng() * 0.8);
      const p = tipNow();
      particles.glow.spawn({ x: p.x, y: p.y + 0.03, z: p.z, vx: (rng() - 0.5) * 0.12, vy: 0.25 + rng() * 0.15,
        vz: rng() * 0.08, life: 1.1, size: 0.035, sizeEnd: 0.01, color: ember, colorEnd: emberEnd, gravity: -0.15, drag: 0.6 });
    }
    if (due.ash <= 0) {
      due.ash += SHED.ash * (0.6 + rng() * 0.8);
      const p = tipNow();
      particles.smoke.spawn({ x: p.x, y: p.y - 0.02, z: p.z + 0.02, vx: (rng() - 0.5) * 0.08, vy: -0.02,
        vz: 0.03 + rng() * 0.05, life: 2.4, size: 0.022, sizeEnd: 0.015, color: ash, alpha: 0.8, gravity: 0.1, drag: 1.5 });
    }
  };
}
