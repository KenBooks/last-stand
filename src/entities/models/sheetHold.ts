// A hand holding a sheet of paper by its edge: the fingers flat on its back (hands.ts `layFlat`) and the thumb laid
// flat along its face, its pad on the paper and its nail away from it, towards the eyes, as a map or a letter is
// held up to read.
// `pinch` (hands.ts) is a book's hold: its thumb goes round a board's end as round a spine, its knuckle bowed out
// from the end. Round a sheet a millimetre thick that bowed the knuckle 6 cm out from the paper towards the eye, the
// thumb's last bone coming back to the face behind it and lying on its side: through the hero's own eyes a ball with
// a bare stub over it (an adversarial review of the map in the heroes' hands: "featureless cones on shapeless lumps";
// from the owner, "does this look like normal hands to you?").
import { Quat, Vec3 } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';
import { clamp } from '../../util';
import { layFlat, type Hand } from './hands';

/** a digit's bone runs down its joint's -y, and its nail lies on its +z (handShape.ts `nail`) */
const TIPWARD = new Vec3(0, -1, 0), NAIL = new Vec3(0, 0, 1);
/** out of the sheet's face on the thumb's side, in the hand's own space: the way the palm faces */
const OFF_FACE = new Vec3(0, 0, -1);
/** the rolls tried either way round, and the halvings of the step about the best of them */
const TRIED = 24, HALVINGS = 6;
/** the thumb on the sheet: how much of its turn onto its pad its root takes and how much its last bone, the bone
 *  between them the rest; the most its first bone may slope out of the hand's plane to reach the face (its sine); how
 *  far its last bone presses back onto the paper (rad: a thumb holding a sheet bends back a little at its last joint,
 *  its pad flat); and the most it's rolled about its length onto its pad (rad). The whole turn (1.9 rad on a mage's
 *  hand) puts its nail square out of the face, towards his eyes. Taken at the root, it wrung the skin of the ball of
 *  the thumb into a blade; taken by the first two bones, the skin of the web between the thumb and the index finger,
 *  blended between the thumb's root and the palm, folded through itself, dark jagged facets at the root of each thumb
 *  through his own eyes (from play: "mage hand terrible"); capped at 0.7 to keep it whole, each thumb lay on its side
 *  with its nail 84 to 90 degrees off his eyes, smooth sausages with no nail (from the owner: "hands need nails
 *  pointing in the proper direction, this is the biggest fail now"). Taken at the last joint alone, the nail faced
 *  him but that joint, a hinge, turned 111 degrees about its bone (from the owner: "mage hands still twisted");
 *  0.8 at the root folded the skin of the thumb's ball by the wrist. Split 0.4, 0.5 and 0.1 with the palm
 *  turned to the sheet (`slant`), the last joint turns 8 degrees and each nail is 13 to 30 degrees off his eyes
 *  (`lab ui --states villageMapHeld` reads both, its canaries the cap and the last joint's whole roll) */
const THUMB = tunable('sheetThumb', { rootRoll: 0.4, tipRoll: 0.1, slopeMost: 0.8, press: 0.12, rollMost: Math.PI });
/** the grip, by the hand's own size (a fighter's is a quarter larger than a mage's: at a mage's 12 mm before the
 *  palm, his knuckles and the ball of his palm stood through the paper, his fingers over the map): how far before
 *  the palm the sheet lies, over his stoutest finger's half-thickness (at 1.15 a glove's palm and a wrist's
 *  wrappings stood through the paper along its lower edge: a review's "glove tearing through the map"); how thick it
 *  is (m); and how far down the hand from the wrist its edge lies (the hand's own units, a plain hand's 52 mm) */
export const SHEET_GRIP = tunable('mapGrip', { over: 2.2, thick: 0.001, end: 0.074 });
/** the thumb's splay in a hold a wrap is laid over (`sheetHeld`): across the sheet's edge, as the map's hold has it
 *  (`entities/heldMap.ts`'s `HOLD.splay`) */
const HELD_SPLAY = -0.3;

const _posed = [new Quat(), new Quat(), new Quat()], _rolled = [new Quat(), new Quat(), new Quat()];
const _ways = [new Vec3(), new Vec3(), new Vec3()];
const _rest = new Quat(), _swing = new Quat(), _way = new Vec3(), _nail = new Vec3(), _along = new Vec3();
const _offFace = new Vec3(), _slant = new Quat(), _fromEdge = new Vec3();
const UP_HAND = new Vec3(0, 1, 0);

/** The thumb's bones (the hand's own space) as they're posed, into `_posed`, and the way each lies, into `_ways`. */
function readPosed(h: Hand): void {
  h.thumb.j.forEach((joint, n) => {
    if (n === 0) _posed[0].copy(joint.quaternion);
    else _posed[n].copy(_posed[n - 1]).multiply(joint.quaternion);
    _ways[n].copy(TIPWARD).applyQuaternion(_posed[n]);
  });
}

/** The thumb's bones turned onto `_ways`, each swung the least way from where the bone before it carries it and then
 *  the first two rolled about their own lengths, `roll` between them: into `_rolled`. */
function turnOnto(h: Hand, roll: number): void {
  for (let n = 0; n < 3; n++) {
    if (n === 0) _rest.copy(_posed[0]);
    else _rest.copy(_rolled[n - 1]).multiply(h.thumb.j[n].quaternion);
    _swing.setFromUnitVectors(_way.copy(TIPWARD).applyQuaternion(_rest), _ways[n]);
    _rolled[n].copy(_swing).multiply(_rest);
    const share = n === 0 ? THUMB.rootRoll : n === 1 ? 1 - THUMB.rootRoll - THUMB.tipRoll : THUMB.tipRoll;
    if (share) _rolled[n].premultiply(_swing.setFromAxisAngle(_ways[n], roll * share));
  }
}

/** How squarely the thumb's nail faces out of the sheet's face with its bones turned onto `_ways` and rolled `roll`. */
function nailOut(h: Hand, roll: number): number {
  turnOnto(h, roll);
  return _nail.copy(NAIL).applyQuaternion(_rolled[2]).dot(_offFace);
}

/** The roll (rad) that turns the thumb's nail most squarely out of the sheet's face. */
function rollOntoPad(h: Hand): number {
  let step = (Math.PI * 2) / TRIED, best = 0, most = -Infinity;
  for (let n = 0; n < TRIED; n++) {
    const roll = n * step - Math.PI, faces = nailOut(h, roll);
    if (faces > most) { most = faces; best = roll; }
  }
  for (let n = 0; n < HALVINGS; n++) {
    step /= 2;
    const less = nailOut(h, best - step), more = nailOut(h, best + step);
    if (less > most) { most = less; best -= step; }
    if (more > most) { most = more; best += step; }
  }
  return best;
}

/** `h` put as it holds a sheet (the fingers flat behind it, the thumb across its edge), for what is laid over the
 *  hand as it's built (a fighter's wrap, `fighterWrap`'s `poses`: laid over the fist and the hand at rest alone,
 *  the thumb brought across the palm drew its web's skin out through the strip, dark teeth along the strip's edge
 *  through his own eyes). In the hand's model's own metres, the model at its own size. */
export function sheetHeld(h: Hand): () => void {
  return () => {
    let stoutest = 0;
    for (const finger of h.f) stoutest = Math.max(stoutest, finger.r);
    holdSheet(h, SHEET_GRIP.over * stoutest * h.vis.scale.x, SHEET_GRIP.thick, HELD_SPLAY);
  };
}

/**
 * `h` holding a sheet by its edge: its fingers flat on the sheet's back, `board` m before the palm (m, the world's,
 * as `layFlat`'s), and its thumb flat on its face, `thick` m further: the first bone from its root out to the face's
 * level, the two after it lying along the face, `splay` out from the fingers' way (rad), the pad on the paper and the
 * nail out. `slant` (rad) is how far the sheet is turned from the palm's plane about the hand's length, through its
 * edge at the thumb's root: a hand holding a sheet up to the eyes faces it partly, its palm towards the sheet's
 * middle (`entities/heldMap.ts`'s `HOLD.roll`).
 */
export function holdSheet(h: Hand, board: number, thick: number, splay: number, slant = 0): void {
  layFlat(h, board, slant);
  const thumb = h.thumb, root = thumb.j[0].position, k = h.vis.scale.x;
  readPosed(h);
  _slant.setFromAxisAngle(UP_HAND, slant);
  _offFace.copy(OFF_FACE).applyQuaternion(_slant);
  // (how far the thumb's root stands before the face, and how far its middle lies on it: its half-thickness off it)
  _fromEdge.set(0, 0, root.z + board / k);
  const before = _fromEdge.dot(_offFace), lies = thick / k + thumb.r;
  const outward = Math.sign(root.x) || 1;
  _along.set(outward * Math.sin(splay), -Math.cos(splay), 0).applyQuaternion(_slant);
  const slope = clamp((lies - before) / thumb.len[0], -THUMB.slopeMost, THUMB.slopeMost);
  _ways[0].copy(_along).multiplyScalar(Math.sqrt(1 - slope * slope)).addScaledVector(_offFace, slope);
  _ways[1].copy(_along);
  _ways[2].copy(_along).multiplyScalar(Math.cos(THUMB.press)).addScaledVector(_offFace, -Math.sin(THUMB.press));
  turnOnto(h, clamp(rollOntoPad(h), -THUMB.rollMost, THUMB.rollMost));
  const joints = thumb.j;
  joints[0].quaternion.copy(_rolled[0]);
  joints[1].quaternion.copy(_rest.copy(_rolled[0]).invert().multiply(_rolled[1]));
  joints[2].quaternion.copy(_rest.copy(_rolled[1]).invert().multiply(_rolled[2]));
}
