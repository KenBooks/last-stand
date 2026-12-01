// The classes' data as the icons tool reads it (skills.mjs, keyData.mjs): on a made-up class, then on the game's own
// classes, each of whose skills must have words for the key diagrams.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NOTES, classKeys, keysIn } from '../keyData.mjs';
import { classSkills, skillsIn } from '../skills.mjs';

/** a class's data as the game writes it, cut down */
const SOURCE = `export const TEST: ClassDef = {
  id: 'test', name: 'Tester', accent: '#a0b0c0',
  skills: [
    { key: 'mouse0', impl: 'boltA', name: 'Bolt A', school: 'arcane', icon: { glyph: 'x', color: '#112233' } },
    { key: 'mouse0', impl: 'boltF', name: 'Bolt F', school: 'fire', channel: true, icon: { color: '#445566' } },
    { key: 'mouse2', impl: 'guard', name: 'Guard', needs: 'shield', fallback: { dual: 'fangs' }, icon: {} },
    { key: '1', impl: 'fangs', name: 'Fangs', draw: { time: 1 }, icon: { color: '#778899' } },
    { key: '1', impl: 'later', name: 'Later', icon: { color: '#aabbcc' } },
  ],
};`;

test("skills are read in order, each with its own icon's colour, white without one", () => {
  const skills = skillsIn(SOURCE);
  assert.deepEqual(skills.map((skill) => skill.impl), ['boltA', 'boltF', 'guard', 'fangs', 'later']);
  assert.equal(skills[0].colour, '#112233');
  assert.equal(skills[2].colour, '#778899');
});

test("a key's schools are listed last first, its fallbacks after it, and the last skill listing a key wins", () => {
  const keys = keysIn(SOURCE);
  assert.equal(keys.name, 'Tester');
  assert.equal(keys.accent, '#a0b0c0');
  const left = keys.keys.get('mouse0');
  assert.deepEqual(left.map((bound) => [bound.impl, bound.gear, bound.held]), [
    ['boltF', 'Fire staff', true],
    ['boltA', 'Arcane staff', false],
  ]);
  const right = keys.keys.get('mouse2');
  assert.deepEqual(right.map((bound) => [bound.impl, bound.gear, bound.held]), [
    ['guard', 'With a shield', false],
    ['fangs', 'A weapon in each hand', true],
  ]);
  assert.deepEqual(keys.keys.get('1').map((bound) => bound.impl), ['later']);
  assert.deepEqual(keys.keys.get('q'), []);
});

test("every class of the game's binds every key, each skill with words for the diagram", () => {
  const classes = classSkills();
  assert.ok(classes.size >= 3);
  for (const classId of classes.keys()) {
    for (const [key, bound] of classKeys(classId).keys) {
      assert.ok(bound.length > 0, `${classId} ${key}`);
      for (const skill of bound) {
        assert.ok(skill.impl in NOTES, `${classId} ${skill.impl}`);
      }
    }
  }
});
