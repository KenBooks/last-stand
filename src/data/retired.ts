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

/** Former Ranger Trial. Its implementation and clips remain available to the Moonleap lab. */
export const MOONLEAP: SkillDef = {
  key: '3', impl: 'moonleap', name: 'Moonleap',
  desc: 'Hold to aim and release to leap up to 22 metres. For 4 seconds, draw twice as fast and dodge melee attacks and slams. Projectiles can still hit you. Up to 6 aimed Nockshots seek heads for guaranteed critical hits. Against bosses, they increase your critical chance instead.',
  // (Kenneth's: "a very long superhero style jump in slow mo... in that time you have time to hit enemies, while the
  // arrow helps aim on its own for headshots". Listed before Snarebloom, which stays key 3's default: a class's
  // defaults take the last skill listed for a key. 6 arrows: a Nockshot drawn to full and reloaded twice as fast
  // in its 4 s; a 30 s cooldown, as it's a leap away from danger and a volley of sure crits at once)
  tags: ['movement', 'physical'], cost: 40, cooldown: 30, castTime: 0, aimed: true, ripsThrough: true,
  range: 22, duration: 4, missiles: 6,
  icon: { glyph: '☾', color: '#bcd7ff' },
};
