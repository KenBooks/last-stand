// The classes' skills as the game's data lists them (`src/data/classes/<class>.ts`): each skill's impl name, which
// names its painted icon (`src/ui/skillArt/<impl>.webp`), its name and its icon's colour (`SkillDef.icon.color`).
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** the repository's root */
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
/** the classes' data files */
export const CLASSES = join(ROOT, 'src', 'data', 'classes');
/** where the game finds the painted icons */
export const ART = join(ROOT, 'src', 'ui', 'skillArt');

/** a skill's impl and name, as its first line in the data gives them */
const SKILL = /impl: '(\w+)', name: '([^']+)'/g;
/** the colour of the first icon after it, the skill's own */
const COLOUR = /icon: \{[^}]*color: '(#[0-9a-fA-F]{6})'/g;

/**
 * One skill of a class: its impl (its icon's file name), its name and its icon's colour.
 * @typedef {{ impl: string, name: string, colour: string }} Skill
 */

/**
 * The skill's painted icon, where the game finds it.
 * @param {Skill} skill
 */
export function artOf(skill) {
  return join(ART, `${skill.impl}.webp`);
}

/**
 * The skills a class's data file lists, in its order.
 * @param {string} source
 * @returns {Skill[]}
 */
export function skillsIn(source) {
  const skills = [];
  for (const match of source.matchAll(SKILL)) {
    COLOUR.lastIndex = match.index + match[0].length;
    const colour = COLOUR.exec(source);
    skills.push({ impl: match[1], name: match[2], colour: colour ? colour[1] : '#ffffff' });
  }
  return skills;
}

/**
 * Each class's skills, by the name of its data file (`mage`, `ranger`, `warrior`), in the files' order.
 * @returns {Map<string, Skill[]>}
 */
export function classSkills() {
  const classes = new Map();
  const files = readdirSync(CLASSES).filter((name) => name.endsWith('.ts')).sort();
  for (const file of files) {
    const skills = skillsIn(readFileSync(join(CLASSES, file), 'utf8'));
    if (skills.length) {
      classes.set(file.slice(0, -'.ts'.length), skills);
    }
  }
  return classes;
}
