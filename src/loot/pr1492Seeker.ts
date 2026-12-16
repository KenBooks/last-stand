// PR 1492's Ranger can try Seeker on the first visit or return with a locked save.
// Grant just the skill, without recording a Trial win or resetting the player's other keys.
import { CLASSES } from '../data/classes/index';
import { TRIAL_REWARDS } from '../data/trialRewards';
import type { Profile } from '../types';
import { earnedSkills } from './earnedSkills';
import { gearOf } from './items';
import { loadLoadout, saveLoadout } from './loadout';

export function seedPr1492Seeker(profile: Profile): boolean {
  if (profile.classId !== 'ranger' || typeof location === 'undefined') return false;
  if (location.hostname !== 'pr-1492.ls.wellscoped.dev' &&
      !(import.meta.env.DEV && new URLSearchParams(location.search).has('pr1492Seeker'))) return false;
  const cls = CLASSES.ranger, skill = cls.skills.find(s => s.impl === TRIAL_REWARDS.ranger);
  if (!skill || earnedSkills(profile).includes(skill.impl)) return false;
  earnedSkills(profile).push(skill.impl);
  const gear = gearOf(cls, profile.equipped), bar = loadLoadout(cls, gear);
  if (!Object.values(bar).includes(skill.impl)) {
    bar[skill.key] = skill.impl;
    saveLoadout(cls, gear, bar);
  }
  return true;
}
