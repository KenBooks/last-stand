// tools/lab `sit --reach`: a seat sat on from beside it alone (`Seat.reach`: the library's armchair). From Kenneth: its
// "E Sit" showed with him on the rug 1.5 to 2 m off, and he wanted it only right beside it. Stood `FAR` off its circle
// before it, pointed at, it must stay unlit with no prompt and E must set him off to nothing; stood just clear of it,
// it must be outlined with its prompt and E must sit him. `--canary` takes the seat's reach away (every seat's 12 m,
// `SIT.reach`), which the far check must catch.
import { G } from '../../../src/state';
import { SIT } from '../../../src/entities/sitting';
import { groundHeight } from '../../../src/world/ground';
import { fromCircles, type Seat } from '../../../src/world/seats';
import type { Fixture, Lab, Report } from './lab';
import { HERO_RADIUS } from '../../../src/data/balance';
import { satWhole, seatLit, seatMiddle, showPlace, standAt, within, type SeatCase } from './sit';

const RATE = 60;
/** how far off the seat's circle he stands for the far check (m, his middle: where Kenneth stood, on the rug) and,
 *  beside it, how much clear of its circle his body stands (m) */
const FAR = 1.5;
const BESIDE_GAP = 0.05;
/** frames the far check points at it (outlined at once where it's in reach: `SIT.look` is none), frames E may take to
 *  set him off, and how long he may take to sit once set off (s) */
const POINTED_FOR = 20;
const KEY_TAKES = Math.round(SIT.asked * RATE);
const SIT_MOST = 15;
/** the ways round its front he's tried from, out of the way it faces (rad): straight before it, then its sides */
const AROUND = [0, 0.6, -0.6, 1.2, -1.2];

/** Every seat of `cases` with a reach of its own: no prompt from afar, the prompt and a sit from beside it. */
export async function sitReach(lab: Lab, cases: readonly SeatCase[], fixture: Fixture, canary: boolean)
  : Promise<Report> {
  const text = [`the ${lab.player.cls.id}: seats pointed at from ${FAR} m off and from beside them`];
  const problems: string[] = [];
  const moments: Awaited<ReturnType<Lab['screen']>>[] = [];
  let tried = 0;
  for (const c of cases) {
    await showPlace(lab, c, fixture);
    const seat = c.pick(G.arena.seats);
    if (!seat || seat.reach === undefined) continue;
    tried++;
    const reach = seat.reach;
    if (canary) delete seat.reach;
    try {
      const far = await pointedFrom(lab, c, fixture, seat, FAR);
      text.push(`  ${c.name} (reach ${reach} m), from ${FAR} m: ${far.lit ? 'OUTLINED' : 'not outlined'}, `
        + `${far.hint ? 'a prompt' : 'no prompt'}, E ${far.set ? 'SET HIM OFF' : 'did nothing'}`);
      moments.push(far.shot);
      const caught = far.lit || far.hint || far.set;
      if (canary) {
        text.push(`  canary, the ${c.name}'s reach taken away: ${caught ? 'caught' : 'MISSED'}`);
        if (!caught) problems.push(`sit --reach: the canary (the ${c.name} pointed at from 12 m) was missed`);
        continue;
      }
      if (caught) problems.push(`sit --reach: the ${c.name} could be sat on from ${FAR} m off it`);
      const near = await pointedFrom(lab, c, fixture, seat, lab.player.radius + BESIDE_GAP);
      moments.push(near.shot);
      const sat = near.set && await within(lab, () => satWhole(lab.player.sitting.pose), SIT_MOST * RATE);
      text.push(`  ${c.name}, from beside it: ${near.lit ? 'outlined' : 'NOT OUTLINED'}, `
        + `${near.hint ? 'a prompt' : 'NO PROMPT'}, E ${sat ? 'sat him' : 'DIDN\'T SIT HIM'}`);
      if (!near.lit || !near.hint || !sat) problems.push(`sit --reach: from beside the ${c.name}, E didn't sit him`);
    } finally {
      seat.reach = reach;
    }
  }
  if (!tried) problems.push('sit --reach: no seat tried has a reach of its own');
  return { text: text.join('\n'), problems, moments };
}

/** What pointing at `seat` from `off` its circle (his middle), on clear floor before it facing it, showed and what
 *  E then did: outlined, a prompt, set off to sit; pictured as the player sees it. */
async function pointedFrom(lab: Lab, c: SeatCase, fixture: Fixture, seat: Seat, off: number)
  : Promise<{ lit: boolean; hint: boolean; set: boolean; shot: Awaited<ReturnType<Lab['screen']>> }> {
  const at = before(seat, off);
  const mid = seatMiddle(seat);
  await standAt(lab, c, fixture, at, Math.atan2(mid.x - at[0], mid.z - at[1]));
  const { player } = lab;
  player.sits = true;
  lab.aim = mid;
  const stood = fromCircles(seat, player.pos.x, player.pos.z);
  const lit = await within(lab, () => seatLit(seat), POINTED_FOR);
  const hint = !!player.sitting.hintAt;
  const shot = await lab.screen(`${c.name}: pointed at from ${stood.toFixed(2)} m off its circle`);
  await lab.step(1, () => ({ keys: ['e'] }));
  const set = await within(lab, () => player.sitting.walking || player.sitting.placed, KEY_TAKES);
  return { lit, hint, set, shot };
}

/** Clear floor `off` from the seat's circle (his middle), before it as it faces or a little round to its sides. */
function before(seat: Seat, off: number): [number, number] {
  const o = seat.circles[0], faces = seat.faces ?? { x: -o.x, z: -o.z };
  const ahead = Math.atan2(faces.x, faces.z);
  for (const turn of AROUND) {
    const x = o.x + Math.sin(ahead + turn) * (o.r + off), z = o.z + Math.cos(ahead + turn) * (o.r + off);
    if (clearBeside(seat, x, z) && groundHeight(x, z) < 0.05) return [x, z];
  }
  throw new Error(`lab: sit --reach: no clear floor ${off} m before the seat`);
}

/** Whether a hero stands at (`x`, `z`) clear of the wall and of every prop but the seat itself (`clearOfProps` keeps
 *  him a body's width off the seat too, and right beside it is where he's wanted). */
function clearBeside(seat: Seat, x: number, z: number): boolean {
  if (G.arena.wall.roomOut(x, z, HERO_RADIUS) <= 0) return false;
  const others = G.arena.obstacles.filter((o) => !seat.circles.includes(o));
  return others.every((o) => Math.hypot(x - o.x, z - o.z) > o.r + HERO_RADIUS);
}
