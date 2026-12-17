// The spots Odo's curios for sale stand on in his shop (data/decor.ts `SHOP_SPOT_DEFS`), as the shop's builder lays
// them (world/houses/merchant.ts, which a worker may run): the grand plinth beyond his counter's east end, two slim
// stands and the display table's runner, each spot a holder left bare. The curios are stocked on them on the page
// (world/shopDecor.ts, which loads every curio's model, #1506).
import { LitMaterial, Node } from '../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { mulberry } from '../util';
import { SHOP_PLINTH, SHOP_SPOT_DEFS, SHOP_SPOTS, SHOP_STAND, type ShopSpotDef } from '../data/decor';
import { box, keepApart, type Build } from './rooms';

/** a spot's holder's name, found again by the page in the room its worker built */
export const spotName = (i: number): string => `curio spot ${i}`;

/** The plinth, the stands and the spots built into the shop (world/houses/merchant.ts), each spot bare till the shop
 *  is stocked (`liveShopDecor`, on the page: the room may be built in a worker, #1506). */
export function dressShopDecor(b: Build): void {
  const veneer = oakVeneer();
  for (const def of SHOP_SPOT_DEFS) if (def.on !== 'table') plinth(b, def, veneer);
  for (let i = 0; i < SHOP_SPOTS; i++) {
    const spot = SHOP_SPOT_DEFS[i];
    const holder = new Node();
    holder.name = spotName(i);
    holder.position.set(...spot.at);
    holder.rotation.y = spot.turn;
    b.g.add(holder);
    keepApart(holder, true);
  }
}

/** One leaf of stained oak shared by the three caps. The room's metre-scale oak reads as stripes this close.
 *  Bend the growth lines together around two eyes, with fine broken fibres running along them. */
function oakVeneer(): LitMaterial {
  const size = 768, canvas = canvasOf(size, size), cx = ctx2d(canvas), rng = mulberry(1289);
  const eye = (dx: number, dy: number) => dy * 2.7 / (1 + (dx / 65) ** 2 + (dy / 17) ** 2);
  cx.fillStyle = '#522d19';
  cx.fillRect(0, 0, size, size);
  for (let y = -40; y < size + 40; y += 0.8 + rng()) {
    const ring = rng() < 0.12;
    cx.lineWidth = ring ? 1 + 3 * rng() : 0.5 + rng();
    cx.strokeStyle = ring ? '#1a080455' : rng() < 0.55 ? '#200b0744' : '#df99562e';
    cx.beginPath();
    for (let x = 0; x <= size; x += 4) {
      const wave = 10 * Math.sin(0.009 * x + y * 0.014) + 3 * Math.sin(x * 0.032 - y * 0.025);
      const grain = y + wave + eye(x - 163, y - 279) + eye(x - 603, y - 530) + rng() * 1.1;
      if (!ring && rng() < 0.08) cx.moveTo(x, grain);
      else cx.lineTo(x, grain);
    }
    cx.stroke();
  }
  const map = textureFromCanvas(canvas);
  map.anisotropy = 4;
  return new LitMaterial({ map, roughness: 0.76 });
}

/** A spot's plinth on the floor, the grand one or a slim stand: a block on a timber foot, a brass band, an oak cap
 *  (its top the spot's height). */
function plinth(b: Build, def: ShopSpotDef, veneer: LitMaterial): void {
  const frame = new Node();
  frame.name = def.on === 'plinth' ? 'curio plinth' : 'curio stand';
  frame.position.set(def.at[0], 0, def.at[2]);
  frame.rotation.y = def.turn;
  b.g.add(frame);
  const { wide: w, top } = def.on === 'plinth' ? SHOP_PLINTH : SHOP_STAND;
  box(frame, w + 0.08, 0.08, w + 0.08, 0, 0, 0, b.M.timber);
  box(frame, w - 0.06, top - 0.13, w - 0.06, 0, 0.08, 0, b.M.panel);
  box(frame, w, 0.03, w, 0, top - 0.05, 0, b.M.brass);
  const cap = w + 0.04;
  const uv = box(frame, cap, 0.025, cap, 0, top - 0.025, 0, veneer).geometry.attributes.uv;
  // Room boxes put a tile on two metres. Fit the whole leaf to this cap.
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 / cap, uv.getY(i) * 2 / cap);
  // A narrow brass line inlaid around the edge, outside the piece's footprint.
  const inlay = 0.0025, offset = w / 2 + 0.005;
  for (const sign of [-1, 1]) {
    box(frame, 2 * offset + inlay, 0.001, inlay, 0, top - 0.0005, sign * offset, b.M.brass);
    box(frame, inlay, 0.001, 2 * offset - inlay, sign * offset, top - 0.0005, 0, b.M.brass);
  }
  b.obstacles.push({ x: def.at[0], z: def.at[2], r: w * 0.62, h: top });
}
