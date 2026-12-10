// Colossus Form's tuning (the warrior's: combat/skills/colossusForm.ts, entities/colossusForm.ts, docs/agents/colossus-form.md):
// what the form does to him for its `duration` (the skill's own, in data/classes/warrior.ts), each number a first take
// for Kenneth to tune in play. A dev build tunes them live as `colossusForm.<field>` (`lab --tune`).

export const COLOSSUS = {
  /** how many times his size he grows to, and the seconds it takes to grow and to crumble back (eased) */
  scale: 2,
  grow: 0.5,
  shrink: 0.6,
  /** the share of every blow he still takes: `taken` (0.6: 40% less) at the run's first wave and in the village,
   *  falling evenly to `takenLate` (0.45: 55% less) by wave `lateWave` and held there (`formTakenAt`) */
  taken: 0.6,
  takenLate: 0.45,
  lateWave: 60,
  /** his pace's share: a giant's heavier stride */
  pace: 0.85,
  /** a step's shockwave: at most one every `stepEvery` s (a ring on the floor under 1.5 a second: the flash rule), the
   *  metres walked between two, its reach round his feet (m: `stepRadius` at the first wave and in the village, growing
   *  evenly to `stepRadiusLate` by `lateWave`), and how hard it throws (m/s) */
  stepEvery: 0.7,
  stride: 2.6,
  stepRadius: 3,
  stepRadiusLate: 4.5,
  stepKnock: 5,
  /** what a step deals each foe in its ring (`stepDamageOn`), so it matters at any wave and with any gear: `stepShare`
   *  of his own blow (Rending Cleave as his weapons are held, Savage Fists' punch bare-handed: before his damage
   *  bonuses, which every hit takes), and `stepLife` of the foe's most life, an elite's and a heavy's alike: no step
   *  ends a pack at once, each foe losing its share alone. A boss takes `stepBossLife` of its life instead, a fixed
   *  smaller share: its life is a fight's, and 3% a step would end one in a few walks (at most some 11 steps a form,
   *  about 6% of a boss). Held to no number of its own, as a cap in points would be nothing at wave 60 */
  stepShare: 0.6,
  stepLife: 0.03,
  stepBossLife: 0.005,
  /** his blows while the form lasts (`SLAMS`): their reach and arc times these (the arc no wider than a half turn),
   *  their damage times `slamDamage`, their wind-up times `slamTime`; and each sends a slam's ring through the floor
   *  where it lands, `slamRadius` m round, dealing `slamShare` of the blow to all in it but the foes it struck */
  slamReach: 1.6,
  slamArc: 1.3,
  slamDamage: 1.6,
  slamTime: 1.3,
  slamRadius: 2.6,
  slamShare: 0.5,
  /** the third-person camera's boom times this at full size (its pull-back), eased with his growth */
  boom: 1.7,
  /** through his own eyes, this share of his growth alone: the view rises with him a little and the arms in it are a
   *  little larger (never twice: the view leaping 2 m up and arms filling it would be sickening) */
  eyes: 0.4,
  /** s a host and the fight server still take his hits as slams' after his form was last seen on (combat/hitMost.ts):
   *  a hit reported from his own game arrives a little after his state did, and its last slam lands as it ends */
  heardFor: 1.5,
};

/** The skills whose blows become slams under the form (each impl's): his weapon's and his fists' strikes. A channel
 *  among them (Steel Tempest, Rampage) reaches and hits harder but sends no rings. */
export const SLAMS: readonly string[] = ['cleave', 'crescent', 'powerStrike', 'rampage', 'savageFists', 'tempest', 'twinFangs', 'wrath'];
