# `lab yard`

Every skill the hero can cast with his gear, cast in the village's training yard as the player casts it: its key
pressed and held over an aim (a channel 4.5 s, a drawn shot to full, an aimed skill a moment), from a stand inside
the fence chosen for the skill (a blow 1.6 m from a dummy, a ranged skill at 0.7 of its range up to 7 m, Hailfletch
just past its least reach), with no other dummy on the line to the aim. Each is cast at the three dummies, at four
empty spots (near, far, left, right) and 2 m past the far fence (`page/yard.ts`, one cast `page/yardCast.ts`).

- **It lands where it was aimed**, read as its skill lands: Hailfletch's area's middle (held to where the skill's
  own `areaAt` puts the aim, 0.5 m), Veilstep's arrival (0.7 m, beside a dummy aimed at), Strawman's lure (0.7 m),
  Starfall's and Stormcall's lit strike (the pool's lights the cast lit away from the hero, their middle within
  0.7 m and the skill's scatter), a shot's first volley across the line from the stand to the aim (0.7 m).
  Splintering Bolt homes on the nearest foe by design and is read by the dummies alone; Pounce leaps only at a foe
  and rightly refuses an empty spot.
- **The dummy aimed at registers damage** (its meter's `record`, counted from the cast: the meter's own burst
  starts again after a lull, and read by its total a hit could look like none).
- **Nothing goes past the fence's fade band** (`YARD_FADE` and a frame's flight, #1193): the hero, the shots, the
  lights the cast lit, Hailfletch's area and each of its falling arrows where it comes down, a lure. Aimed past the
  fence a skill refuses or lands inside it.
- `--canary` pins every frame's aim to the yard's middle, whatever was aimed at: the owner's report after #1198
  ("arrow rain can only be cast at one spot, regardless of aiming"). The landings must catch it, or for a hero
  with none to read (the warrior) the dummies he no longer strikes (the ranger's: 32 of 42 caught off, the shots'
  dummies none struck); a canary run passes once it is caught.
- `--skills a,b` casts only those (impl or name); `--pictures` pictures the yard from above as each skill with a
  landing is aimed at each dummy (`--ab` for a before and after).
- `--class` and `--gear` choose the hero and his weapons: run each class and each way of holding them (the warrior's
  `shield`, `twoHanded`, `dual`, `oneHanded`, `bare`; the mage's schools), each about 50 to 100 s on the lent 4080.

Found by it (#1198's fence, from play): Hailfletch's area was clamped into the fence by its whole 4.2 m radius, of
the yard's 5 m half-depth, so every aim came down on a strip 1.6 m deep across the yard's middle, 1.1 to 3.9 m from
where it was aimed; its middle is kept inside the fence now and its arrows fall inside it alone. Thunder
Crescent's light (the two-handed warrior's) stood at the arc's front edge, ahead of where the arc's fade is read,
and at full strength it lit 0.7 to 0.9 m past the fence; it fades by where it stands now (0.5 m). Maelstrom, cast
within its radius of the fence (stood 7 m back in a yard half again larger), was laid onto the fence's bound where it
began and went on beside its line, 1.3 to 2.5 m from its aim; it stands where its straight way is laid on now.
