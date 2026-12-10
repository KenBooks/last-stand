# Colossus Form (the warrior's)

The owner's design (Kenneth): "He turns into a towering stone-and-iron giant, about twice his size, for 8 seconds.
Every step shakes the ground and knocks foes aside, his swings are huge slams, and the camera pulls back to show it.
It changes how the warrior plays for that window."

Every number below is `COLOSSUS` in `src/data/colossusForm.ts` (live in a dev build: `lab --tune colossusForm.scale=2.4`),
and the skill's own in `src/data/classes/warrior.ts` (cost, cooldown, duration). The figures in its tooltip and the
guide are read from them.

## Where it sits

- **Added, never in another's place.** Key 4, listed before Iron Bellow, so each key's default is unchanged (a key's
  default is the last skill listing it, `defaultLoadout`): it is chosen in the loadout editor, for any weapon style,
  bare hands too (no `needs`). Every existing warrior skill stays where it was.
- **The warrior's Trial skill** (Kenneth: "we are doing the Colossus skill instead of the boomerang"): locked till his
  hero wins the Trial (`src/data/trialRewards.ts`, `src/loot/earnedSkills.ts`), out of his book and off his keys till
  then; the win puts it on key 4.
- **Cost and cooldown:** 40 Energy, 50 s; a 0.5 s cast (his roar as the stone climbs him); 8 s.

## While it lasts

- **Size:** his model's root grows to `scale` (2x) over `grow` (0.5 s), an overshooting ease; the gear grows with
  it (it rides his joints). The leg IK reads the world scale, so his feet stay planted and his stride slows by itself.
- **Taken:** blows hurt him `taken` (60%) as much at the run's first wave and in the village, falling evenly to
  `takenLate` (45%) by `lateWave` (60) and held there (`formTakenAt`, read in `Player.takeDamage`).
- **Unshaken:** nothing stuns, roots, seizes or knocks him back (`unshaken` in `Player.stun`, `root`, `seize`, and his
  knock cleared each frame).
- **Pace:** he walks at `pace` (85%).
- **Steps:** each `stride` (2.6 m) walked, and never two within `stepEvery` (0.7 s: at most 1.43 a second, under the
  1.5 Hz flash rule), the floor is shaken round the foot that came down: dust, grit, a dull dark ring (no flash),
  a small shake on his own screen, a thud, and every foe within the ring struck and thrown `stepKnock` out (the class's
  `knocksUpTo` still keeps big foes standing). The ring is `stepRadius` (3 m) at the first wave, growing evenly to
  `stepRadiusLate` (4.5 m) by `lateWave` (`stepRadiusAt`), and drawn that wide. A step deals each foe
  (`stepDamageOn`) `stepShare` (60%) of his own blow (Rending Cleave as his weapons are held, Savage Fists' punch
  bare-handed, before his bonuses, which the hit then takes) and `stepLife` (3%) of the foe's most life, an elite's
  and a heavy's alike, a share no bonus of his raises; a boss `stepBossLife` (0.5%) of its own instead: a boss's life is
  a fight's, and some 11 steps a form at 3% would take a third of it. No cap in points: one that mattered at wave 1
  would be nothing at wave 60. Was a flat 60 a step, a step at wave 60 0.6% of a husk's life. `lab colossusscale`
  reads it (crits off, the roll's low end its floor):

  | Wave | Husk | Brute | Boss (Colossus) | Taken | Ring |
  | --- | --- | --- | --- | --- | --- |
  | 1 | 41 of 135 (30%) | 63 of 620 (10%) | 67 of 5,200 (1.3%) | 0.600 | 3.00 m |
  | 20 | 96 of 1,628 (5.9%) | 241 of 7,476 (3.2%) | 354 of 62,702 (0.57%) | 0.552 | 3.48 m |
  | 60 | 355 of 10,505 (3.4%) | 1,392 of 48,247 (2.9%) | 2,064 of 404,654 (0.51%) | 0.450 | 4.50 m |

  (the lab's warrior: a one-handed blow of 62, his bonuses x1.10.) The wave is the run's (`formWave`: `G.run.wave`, the
  room's on every game), so every game that shows his form draws the ring as wide and none needs telling; the step's
  damage is judged by his own game alone, from his own blow and the foe's life the fight keeps.
- **Slams** (`SLAMS`: his weapon and fist skills, `formed` in `combat/colossusState.ts`): reach and radius `slamReach`
  (x1.6), arc `slamArc` (x1.3, at most a half turn), damage `slamDamage` (x1.6), cast time `slamTime` (x1.3: slower,
  harder). After each instant one lands, a ring through the floor where it struck (`slamAfter`): a shockwave, cracks,
  debris, dust, a shake, and every foe within `slamRadius` (2.6 m) struck for `slamShare` (half) of its damage. A
  channel among them (Steel Tempest, Rampage) is swung bigger and harder but rings nothing (its ticks would ring the
  floor many times a second).
- **The camera:** over the shoulder and from above, the boom pulls out to `boom` (1.7x) with his growth, damped as the
  boom always is (`setBoomScale` in `core/renderer.ts`). Through his own eyes only `eyes` (0.4) of the growth is
  shown: the view rises a little and the arms are a little larger, never twice (motion sickness), and the helm's
  pieces are hidden.
- **The shell** (`entities/models/colossusShell.ts`): layered slabs of rock on each joint (`PLATES`: greaves,
  kneecaps, boots, thighs, belt, belly, breast, flanks, back, collar, a hump, pauldrons, arm plates, gauntlets over
  each forearm and the back of each fist, a helm of cranium, crown, brow and jaw with its eye slit between the last two),
  each a curved slab with an uneven, chipped outline, faceted planes cut across its face, strata grooves, and a tilt of
  its own, its rows staggered L and R; shards jutting from the back and shoulders; tufts of hanging moss. Between them
  glows a dark core of molten rock (`moltenMap`, its emissive tiled round each joint's ellipsoid, `COLOSSUS_GLOW`),
  seen only through the cracks and the eye slit, pulsed by `grow`'s glow at 0.38 a second. The stone is the world's
  rock (`rock(17)`, its colour, relief and roughness, already made as the game loads), each plate placed on its own
  patch of it (`placeOnRock`) and tinted by its vertex colours: a stone of five a plate, strata, dust on faces turned
  up, moss in hollows, its broken sides and its inside darker. What went wrong first (from Kenneth's screenshot: "Need
  a better model than that"): boxes and boulders with flat ember crosses and bars, read as a pile of primitives; then
  plates of even rows read as a puffer jacket, pale vertex colours alone as card, the granite map as one brown, and the
  rock's map on every plate at one place as camouflage. 23.5k triangles at full detail, 5.4k at Very low (`lod`), in
  38 meshes; the grip and shield are scaled up with him (`WEAPON`, not through his eyes), found by name (`grip`,
  `shield`). Each grows in turn from the shins up to the helm, its geometry made once a detail and shared; its meshes
  draw alone (`heroAsOne` would merge them). Its pipelines are made at load: the skill's `warm()` returns
  `ColossusShell.samples()`. While the form lasts, grit and a breath of dust fall from a plate every 0.45 s (`grit` in
  `combat/colossusState.ts`). Look with `lab live` in the village (`startForm` from `colossusState.ts`, then `live
  picture --views front,left,back,third --distance 8`).

- **Its sounds** (`core/sounds/colossusForm.ts`): the roar of the stone climbing over him and the shell's break are
  the owner's recordings (`src/audio/sfx/AGENTS.md`: their cuts), fetched as a hero first has the skill (bound, a
  wave with it, or the form cast), each at a level within 1 dB of the procedural sound it replaces; till they're in,
  those play. The roar is cut to reach its height as he's grown (0.5 s), the settle's thud is played on that frame,
  and the break's first crack is its first sample, played as the shell starts falling. His steps and slams are
  procedural. Every game plays them for its own hero and its partners' as it plays the form (`startForm`).

## Its end

The shell falls off him piece by piece over `shrink` (0.6 s), helm first, each slab tipping out and down, spinning and
shrinking, dust and stones from each, while he shrinks back. Then everything is as it was: his model's scale, the
shell hidden, the camera's boom (`finish`). A reset, a class switch or his model thrown away ends it at once
(`endForm`). Cast again while it lasts, it lasts on from now.

## Sounds

`src/core/sounds/colossusForm.ts`, of `core/audio.ts`'s voices: a rumble and grinding stone as he rises, a low thud each
step, a heavier one each slam, stones crumbling at the end; quiet, under the music's level.

## Co-op

The cast replays on every game as every skill does, so each shows the form; `StateMsg.cs` carries the seconds left so
a game that missed the cast (a joiner mid-form) takes it up (`formOfPartner`). Its steps and slams go through
`hitEnemy`, dealt only where `dealsDamage(by)`. The protocol's part `colossus-form-1`. The bound below adds a step's
slice of the foe's life while his form is on (`stepLifeBound`): at wave 60 a step takes some 1,400 off a brute, past
what a bound of his blows alone may allow. A guest's hits are held to
`hitMost` with `slamDamage` over his class's biggest base only while his form is on as the host knows it
(`Player.slamsUntil`, set as his copy steps the form, and `COLOSSUS.heardFor`, 1.5 s, after it: his reports come a
little late), and on the fight server by his reports' `cs` (`HeroCopy.slamsUntil`, `headless/fightPeer.ts`). Raised
for every warrior whatever he did, it loosened the cheat bound by 1.6 for all of them (the PC Manager's review);
`lab colossus` holds the bound to his own before and after the form (`--canary=bound`). `lab coop --scenarios
colossus --class warrior` reads both screens: 2.00x on each, a step struck once on the host (the host's copy steps
and deals nothing), the shell crumbling on both (`--canary`: the host's copy deals its step itself, read as 2).

## The preview's seed

Its own seed (`loot/prColossus.ts`) went with its PR: on the Trials' PR (#1286) the preview gives every hero his
class's Trial skill earned (`src/loot/pr1286Skills.ts`; `?skills=locked` locks it again).

## Not settled

- The icon is a placeholder glyph (no `src/ui/skillArt/colossusForm.webp`): a painted one is Kenneth's to approve
  (`npm run icons`).
- The numbers are first ones, to tune by feel.
