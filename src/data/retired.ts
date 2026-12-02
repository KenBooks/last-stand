// Skills taken off their classes, kept with their tuning for their future: put one back in its class's `skills` to
// give it to him again. Out of `classes/`, whose files the icon tools read every skill of (`tools/icons`).
import type { SkillDef } from '../types';

/** Hedgeward, taken off the ranger's skills by Snarebloom Arrow (#1056: players found the wall boring, and from the
 *  owner, "its just there in code, if we need it later"): put back in his `skills` to give it to him again. A loadout
 *  saved with it on a key loads Snarebloom there (`ClassDef.replaced`). */
export const HEDGEWARD: SkillDef = {
  key: '3', impl: 'hedgeward', name: 'Hedgeward',
  desc: 'Hold to choose where, release to drive a low wall of sharpened stakes and bramble into the ground across your aim, close by and clear of foes and props, facing away from you. It is a breakable prop like any other: foes go round it, striking it only when no way round is left, big foes walk straight through it, and arrows, blows and spells break it. It stands until broken or the party goes on to the next wave; in the training yard, for 30 seconds.', tags: ['physical'],
  // (waist high and standing until the next wave, from play: "make it shorter, so projectiles go through",
  // "make disappear after each wave", "ranger's vine supposed to be removed when starting a wave (continue) not
  // when ending it"; an ordinary breakable prop, from the owner: "its just another prop, lets not
  // introduce new game mechanics per object"; no cap on how many stand: "dont see why we need a limit")
  // (its reach close before him, from the owner: "Reduce cast range to near player"; it was 6 m)
  cost: 35, cooldown: 14, castTime: 0.45, range: 3, aimed: true,
  // (a prop's health, in the props' own hits: an arrow or a blow 1, a blast 2, a nova 4; from the owner, it
  // "should break easily when struck by enemies")
  wall: { width: 3.6, height: 1, life: 8 },
  icon: { glyph: 'ᚦ', color: '#3fd17a' },
};
