// What `lab resize --drag` read, judged (tools/lab/page/resizeDragRead.ts): a dragged frame held to the still
// frames before it and drawn at its window's scales, the label atlas never emptied, the bar's pieces shown a few
// times at most, and the last size sharp once it has stood.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DRAG_LIMITS, dragProblems, median, most, pageWork } from '../page/resizeDragRead.ts';

/** A frame of `turn` and `frame` ms of the page's work and `gpu` of the GPU's, that emptied the atlas `emptied`
 *  times. */
function frameOf(turn, frame, gpu, emptied = 0) {
  return { turn, heard: 1, frame, gpu, sent: 5, emptied, scale: 1.013, fitted: true };
}

/** `count` frames alike. */
function frames(count, turn, frame, gpu) {
  return Array.from({ length: count }, () => frameOf(turn, frame, gpu));
}

/** A drag read with nothing wrong: its frames a little over the still ones, every size fitted, sharp after. */
function cleanRead() {
  const drag = frames(60, 5, 6, 5);
  drag[0] = frameOf(5, 40, 20);
  return {
    place: 'the village',
    still: frames(30, 4, 5, 4),
    drag,
    after: { unpainted: 0, making: false, scale: 1.024 },
    scaleBefore: 1.024,
    setsMade: 2,
  };
}

test('the median and the most of no values are 0, and the page\'s work is the turn and the frame', () => {
  assert.equal(median([]), 0);
  assert.equal(most([]), 0);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(most([3, 1, 2]), 3);
  assert.equal(pageWork(frameOf(4, 5, 9)), 9);
});

test('a drag whose frames stay near the still ones, every size fitted and its last sharp, has no problem', () => {
  assert.deepEqual(dragProblems(cleanRead()), []);
});

test('a dragged frame past the still frames\' work is named with both', () => {
  const read = cleanRead();
  read.drag = frames(60, 10, 30, 5);
  const problems = dragProblems(read);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /a dragged frame took 40\.0 ms of the page's work, a still one 9\.0/);
});

test('a dragged frame that waits on the GPU past the still frames\' wait is named', () => {
  const read = cleanRead();
  read.drag = frames(60, 5, 6, 30);
  assert.match(dragProblems(read).join('; '), /waited 30\.0 ms for the GPU, a still one 4\.0/);
});

test('an atlas emptied at all is a problem', () => {
  const read = cleanRead();
  read.drag = read.drag.map((frame) => ({ ...frame, emptied: 1 }));
  assert.match(dragProblems(read).join('; '), /emptied the label atlas 60 times/);
  assert.equal(DRAG_LIMITS.emptied, 0);
});

test('a frame drawn at another size\'s scales is a problem, unless the drag is a hand\'s, judged apart', () => {
  const read = cleanRead();
  read.drag[5] = { ...read.drag[5], fitted: false };
  assert.match(dragProblems(read).join('; '), /1 frames of the drag were drawn at a scale not their window's/);
  assert.deepEqual(dragProblems({ ...read, paced: true }), []);
});

test('a drag that keeps every size\'s targets is a problem, one that lets each go is not', () => {
  const read = cleanRead();
  const made = { texturesMade: 36, texelsMade: 9 };
  read.drag = read.drag.map((frame) => ({ ...frame, ...made, texturesFreed: 36, texelsFreed: 9 }));
  assert.doesNotMatch(dragProblems(read).join('; '), /never let go/);
  read.drag = read.drag.map((frame) => ({ ...frame, ...made, texturesFreed: 0, texelsFreed: 0 }));
  assert.match(dragProblems(read).join('; '), /the drag kept 2160 textures it made \(540\.0 M texels\)/);
});

test('the scene\'s targets made again at more than a tenth of a drag\'s frames is a problem', () => {
  const read = cleanRead();
  const remade = { texturesMade: 37, texelsMade: 9, texturesFreed: 37, texelsFreed: 9 };
  const mask = { texturesMade: 1, texelsMade: 1, texturesFreed: 1, texelsFreed: 1 };
  read.drag = read.drag.map((frame, at) => ({ ...frame, ...(at < 6 ? remade : mask) }));
  assert.deepEqual(dragProblems(read), []);
  read.drag[6] = { ...read.drag[6], ...remade };
  assert.match(dragProblems(read).join('; '), /7 of the drag's 60 frames made the scene's targets again \(6 at/);
});

test('more sets of the bar\'s pieces than the drag\'s fittings is a problem', () => {
  const read = cleanRead();
  read.setsMade = 5;
  assert.match(dragProblems(read).join('; '), /5 sets of the bar's pieces were shown/);
});

test('a piece of the bar sculpted while the size moved is a problem, a commit that counts none judges none', () => {
  const read = cleanRead();
  read.movingMade = 3;
  assert.match(dragProblems(read).join('; '), /3 of the bar's pieces were sculpted while the size moved/);
  delete read.movingMade;
  assert.deepEqual(dragProblems(read), []);
});

test('the page\'s scales written while the size moved are a problem, a commit that counts none judges none', () => {
  const read = cleanRead();
  read.movingStyled = 12;
  assert.match(dragProblems(read).join('; '), /scales were written 12 times while the size moved/);
  delete read.movingStyled;
  assert.deepEqual(dragProblems(read), []);
});

test('a last size left at the drag\'s scale, with texts unpainted or pieces still made, is a problem each', () => {
  const read = cleanRead();
  read.after = { unpainted: 3, making: true, scale: 1.013 };
  const problems = dragProblems(read).join('; ');
  assert.match(problems, /3 texts were left unpainted/);
  assert.match(problems, /still being made/);
  assert.match(problems, /scale was 1\.013 once the last size stood, 1\.024 at the same size before/);
});
