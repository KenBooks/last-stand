// Arrange Home's wheel and Esc with a piece chosen (the review of #1463). A touchpad's swipe is many small wheel
// deltas sent at once: it must turn the chosen piece one step, not one for each event. Esc with a piece chosen
// lets the piece go and keeps the editor open, where it closed it and lost every unsaved change.
import { HOUSE_OBJECTS } from '../../../../src/data/houses';
import { Vec3 } from '../../../../src/engine/api/index.ts';
import { G } from '../../../../src/state';
import { ARRANGE_WHEEL, arranging } from '../../../../src/ui/screens/arrange/arrange';
import { furnitureNode } from '../../../../src/furniture/world/furniture';
import { boxOf, type Lab, type PagePoint } from '../lab';
import { caught, type Found, type Planted, type Steps } from '../uiKit';
import { closeCuriosState, openCuriosState } from '../uiScreens';

/** a swipe as a touchpad sends it: this many wheel events in one frame, each this many px (a notch and a little in
 *  all; few enough that a turn for each, the canary, reads as that many steps, not wrapped round to none) */
const SWIPE_EVENTS = 3;
const SWIPE_PX = 40;
/** a furniture turn's step (radians) */
const STEP = Math.PI / 4;
const WHEEL_CANARY: Planted = {
  name: 'Swipe turned',
  what: 'a turn for every wheel event (ARRANGE_WHEEL.notched off)',
};

/** An Arrange Home button by its action. */
function control(action: string): HTMLButtonElement {
  return document.querySelector<HTMLButtonElement>(`#arrange [data-action="${action}"]`)!;
}

/** Where a point of the house (m) stands on the screen (css px). */
function onScreen(x: number, z: number, height: number): PagePoint {
  const projected = new Vec3(x, height, z).project(G.camera);
  return { x: (1 + projected.x) * innerWidth / 2, y: (1 - projected.y) * innerHeight / 2 };
}

/** The war table's turn now, in steps. */
function tableTurn(): number {
  return furnitureNode('war').rotation.y / STEP;
}

/** A turn in steps, wrapped to -3..4 (a node's angle wraps round). */
function wrappedSteps(steps: number): number {
  const whole = Math.round(steps);
  return ((whole % 8) + 11) % 8 - 3;
}

/** Whether a piece is chosen: its Rotate button shows. */
function pieceChosen(): boolean {
  return boxOf(control('rotate')).width > 0;
}

/** Sends one swipe's wheel events over `at` with no frame between them, then lets the screen follow. */
async function swipe(lab: Lab, at: PagePoint): Promise<void> {
  for (let i = 0; i < SWIPE_EVENTS; i++) await lab.wheel(at, SWIPE_PX);
  await lab.step(3);
}

/** Chooses the war table, swipes over it, then presses Esc twice, reading what each does. */
async function wheelAndEscape(lab: Lab, found: Found): Promise<void> {
  const table = HOUSE_OBJECTS.find(object => object.id === 'warTable')!;
  const at = onScreen(table.at[0], table.at[1], .8);
  await lab.click(at);
  await lab.step(3);
  if (!pieceChosen()) throw new Error('arrangeWheel: the war table was not chosen');
  const before = tableTurn();
  await swipe(lab, at);
  const turned = wrappedSteps(tableTurn() - before);
  found.lines.push(`a swipe of ${SWIPE_EVENTS} x ${SWIPE_PX} px turned the table ${turned} step(s)`);
  if (turned !== 1) found.problems.push(`Swipe turned the table ${turned} steps, not one`);
  await lab.press('Escape');
  await lab.step(3);
  if (!arranging()) found.problems.push('Esc with a piece chosen closed the editor');
  else if (pieceChosen()) found.problems.push('Esc with a piece chosen kept it chosen');
}

const STATE: Steps = {
  order: 281,
  async open(lab) {
    await openCuriosState(lab);
    await lab.clickOn(document.querySelector('#curios .cu-arrange')!);
    await lab.step(8);
  },
  async check(canary, lab) {
    const found: Found = { lines: [], problems: [] };
    if (!arranging()) {
      found.problems.push('Arrange Home did not open');
      return found;
    }
    ARRANGE_WHEEL.notched = !canary;
    try {
      await wheelAndEscape(lab, found);
    } finally {
      ARRANGE_WHEEL.notched = true;
    }
    return found;
  },
  close: closeCuriosState,
  canary: caught(WHEEL_CANARY),
};
export default STATE;
