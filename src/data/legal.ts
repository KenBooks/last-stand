// What the game holds legal of gear and hits (loot/legal.ts, combat/hitMost.ts; #1058): bounds worked out from the
// roll tables, so a hand-edited save or a partner's forged numbers are cut down to what honest play could make.

export const LEGAL = {
  /** how far over today's legal roll an item may stand and be kept as it is (rolled under older tables: a retune
   *  mustn't cost an honest player his gear). A save whose checksum fails gets none of it. */
  margin: 1.25,
  /** the highest item level kept at all (none drops past the wave it's rolled at, plus one) */
  ilvlMost: 1000,
  /** an item level this far over the best wave a hero has reached is cut down to it, where his save can't be
   *  trusted (its checksum failed) and for gear another game sends (its loot, its gifts, its trades) */
  ilvlAhead: 2,
  /** a guest's hit the host deals in full: up to this many times the most his class's skills and his legal stats
   *  can make (what the skills scale by that `baseMost` doesn't know: a channel's ramp, a skill added since) */
  hitHeadroom: 1.5,
};
