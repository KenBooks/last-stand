// What a status effect's tooltip says, for the hero as he is (src/ui/statusWords.ts): the way out named by the skills
// on his bar, and none he hasn't got (from play: "tooltips need to be relevant to the current class being played").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eitherOf, statusWords, NO_WAYS } from '../../../src/ui/statusWords.ts';

/** The ways of each hero as his bar gives them, as ui/statusRow.ts's `waysOf` reads it. */
const WARRIOR = { ...NO_WAYS, dashes: ['Bull Rush'], rips: ['Bull Rush'], shield: true };
const BERSERKER = { ...NO_WAYS, dashes: ['Pounce', 'Bloodrush'], rips: ['Pounce', 'Bloodrush'] };
const MAGE = { ...NO_WAYS, dashes: ['Veilstep'], blinks: ['Veilstep'], rips: ['Veilstep'] };
const RANGER = { ...NO_WAYS, cuts: ['Nockshot', 'Lancewood Shot'] };

test('the vines name the warrior\'s charge, and no arrow', () => {
  const words = statusWords('vines', WARRIOR);
  assert.match(words, /Bull Rush tears you free/);
  assert.doesNotMatch(words, /arrow|shot/i);
});

test('the vines name the ranger\'s shots, and no dash', () => {
  const words = statusWords('vines', RANGER);
  assert.match(words, /A shot of Nockshot or Lancewood Shot cuts the vine/);
  assert.doesNotMatch(words, /dash|tears you free/i);
});

test('the vines name the mage\'s Veilstep, and no arrow', () => {
  const words = statusWords('vines', MAGE);
  assert.match(words, /Veilstep tears you free/);
  assert.doesNotMatch(words, /arrow|shot/i);
});

test('a hero with no way out is told it lets go', () => {
  assert.match(statusWords('vines', NO_WAYS), /lets go of you in a moment/);
});

test('the cage names a blink only where the bar has one', () => {
  assert.match(statusWords('caged', MAGE), /or Veilstep through them/);
  assert.doesNotMatch(statusWords('caged', WARRIOR), /through them/);
});

test('a broken guard speaks of a shield only to a shield\'s hero', () => {
  assert.match(statusWords('guardBroken', WARRIOR), /raise your shield/);
  assert.doesNotMatch(statusWords('guardBroken', BERSERKER), /shield/);
});

test('the crowd names what tears through it', () => {
  assert.match(statusWords('hemmed', BERSERKER), /Pounce or Bloodrush tears through it/);
  assert.doesNotMatch(statusWords('hemmed', RANGER), /tears through/);
});

test('an effect the hero changes nothing of keeps its own words', () => {
  assert.equal(statusWords('stunned', WARRIOR), statusWords('stunned', RANGER));
});

test('names read as a line says them', () => {
  assert.equal(eitherOf([]), '');
  assert.equal(eitherOf(['A']), 'A');
  assert.equal(eitherOf(['A', 'B', 'C']), 'A, B or C');
});
