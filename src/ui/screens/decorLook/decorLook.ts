// Inspect the actual piece on Odo's stand. Only Talk to Odo sends the hero to the counter.
import { sfx } from '../../../core/audio';
import { stageCamera } from '../../../core/renderer';
import { DECOR, SHOP_SPOTS, type DecorId } from '../../../data/decor';
import type { VillageObject } from '../../../data/village';
import { boundsOf, Vec3, type Node } from '../../../engine/api/index.ts';
import { askAbout } from '../../../game/decorShop';
import { closedFrom, goUse, villageObject } from '../../../game/village';
import { villageUse } from '../../../game/villageUses';
import { G } from '../../../state';
import { shopDecor } from '../../../world/shopDecor';
import { dialog } from '../../dialogs';
import { openPanels } from '../../menus';
import { screen } from '../../screenKit';
import { showVillageCard } from '../../villageCard';
import { priceTag } from '../decor/decor';
import { cardSpace, drawDecorLook } from './decorLookSheet';

const $ = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;
const reduced = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Inspection {
  from: VillageObject; spot: number; id: DecorId; piece: Node;
  visible: boolean; idle: boolean;
}
let looking: Inspection | null = null;

/** Aim down into open boxes and across taller pieces. Keep clear of the camera's 30 cm near plane even
 *  for jewellery by narrowing the lens, then turn toward the card to centre the piece in the space left. */
function frame(piece: Node, cut = false): void {
  const box = boundsOf(piece);
  const centre = box.getCenter(new Vec3());
  const size = box.getSize(new Vec3());
  const breadth = Math.max(size.x, size.z);
  const span = Math.max(breadth, size.y);
  const distance = 0.5 + span;
  const { side, foot } = cardSpace();
  const aspect = innerWidth / innerHeight;
  const half = span / (1.2 * Math.min(aspect * (1 - side), 1 - foot));
  const back = new Vec3(0.32, size.y < breadth ? 0.85 : 0.42, 1).transformDirection(piece.parent!.matrixWorld);
  const pos = centre.clone().addScaledVector(back, distance);
  const right = new Vec3(back.z, 0, -back.x).normalize();
  const up = new Vec3().crossVectors(back, right);
  const look = centre.addScaledVector(right, half * aspect * side).addScaledVector(up, -half * foot);
  const fov = 360 / Math.PI * Math.atan(half / distance);
  stageCamera({ pos, look, fov, ease: 0.8, leave: 0.65 }, cut || reduced());
}

function close(): void {
  if (!looking) return;
  const { from, visible, idle } = looking;
  looking = null;
  $('#decor-look').classList.add('hidden');
  document.body.classList.remove('spot-shown');
  stageCamera(null, reduced());
  G.player.show(visible);
  G.player.idle = idle;
  closedFrom(from);
}

dialog({ open: () => !!looking, close });
villageUse('decor', {
  use(from) {
    const spot = Number(from.id.replace('shopDecor', ''));
    const shop = shopDecor();
    if (!shop || !(spot >= 0 && spot < SHOP_SPOTS) || looking) return;
    const id = shop.shownAt(spot);
    const piece = shop.holderAt(spot).children.find((child) => child.userData.curio === id);
    if (!id || !piece) return;
    showVillageCard(null);
    openPanels(null);
    const hero = G.player;
    looking = { from, spot, id, piece, visible: hero.obj.visible, idle: hero.idle };
    hero.idle = true;
    hero.vel.set(0, 0, 0);
    hero.walkTo = null;
    hero.show(false);
    $('#dl-name').textContent = DECOR[id].name;
    $('#dl-story').textContent = DECOR[id].line;
    priceTag($('#decor-look .db-tag'), id);
    $('#decor-look').classList.remove('hidden');
    document.body.classList.add('spot-shown');
    frame(piece);
  },
  leave: close,
  shows: (o) => looking?.from === o,
});

screen({
  init() {
    drawDecorLook();
    $('.dl-back').onclick = () => { sfx.click(); close(); };
    $('.dl-talk').onclick = () => {
      if (!looking) return;
      const { spot, id } = looking;
      close();
      const counter = villageObject('shopCounter');
      if (!counter || shopDecor()?.shownAt(spot) !== id) return;
      askAbout(spot);
      goUse(counter);
    };
    addEventListener('resize', () => { if (looking) frame(looking.piece, true); });
  },
  frame() {
    if (looking && shopDecor()?.shownAt(looking.spot) !== looking.id) close();
  },
});
