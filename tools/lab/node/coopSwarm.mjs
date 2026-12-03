// The dense wave, as two game pages advance it through the same delayed link as the other co-op scenarios.
import { labError } from './errors.mjs';

const LINK_MARGIN_MS = 1150;
/** A wave's rise, delayed reports and some movement, in frames. */
const RISE_FRAMES = 110;

/** Gives the host and guest time for a hit and its acknowledgment to travel both ways. */
function settleFrames(pair) {
  return Math.ceil((pair.link.delay * 2 + pair.link.jitter * 6 + LINK_MARGIN_MS) / pair.frameMs);
}

/** The findings from a wave of ordinary foes and an elite, replicated across two actual game pages. */
export async function swarmTogether(pair, lines, { experimental, canary, pictures }) {
  const problems = [];
  const both = (fn, args) => Promise.all(pair.pages.map((page) => pair.call(page, fn, args)));
  const read = () => both('coopSwarmRead');
  const check = (condition, problem) => {
    if (!condition) problems.push('swarm: ' + problem);
  };

  await both('coopClearWave');
  const [fixture] = await both('coopSwarmSetUp', { experimental });
  if (!fixture) throw labError('coop swarm: the host did not create the wave');
  await pair.run(RISE_FRAMES + settleFrames(pair));
  await both('coopDrawing', { on: true });
  await pair.turn(1);
  const [host, guest] = await read();
  await both('coopDrawing', { on: false });

  const standing = (seen) => seen.foes.filter((foe) => foe.alive && !foe.rising);
  const hostFoes = standing(host), guestFoes = standing(guest);
  const copies = new Map(guestFoes.map((foe) => [foe.id, foe]));
  const started = new Map(fixture.wave.map((foe) => [foe.id, foe]));
  const moved = hostFoes.filter((foe) => {
    const start = started.get(foe.id);
    return start && Math.hypot(foe.x - start.x, foe.z - start.z) > 0.5;
  });
  const agreed = hostFoes.filter((foe) => {
    const copy = copies.get(foe.id);
    return copy && Math.hypot(foe.x - copy.x, foe.z - copy.z) <= 3;
  });
  const size = fixture.wave.length;
  lines.push(`swarm: ${hostFoes.length}/${guestFoes.length} host/guest foes, ${moved.length} moved, `
    + `${agreed.length} copies within 3 m`);
  check(host.phase === 'fighting' && guest.phase === 'fighting', 'both pages must show a fighting wave');
  check(host.role === 'host' && guest.role === 'guest', 'the host and guest did not have their expected fight roles');
  check(host.bulwark === experimental && !guest.bulwark, 'the wrong page ran Bulwark physics');
  check(hostFoes.length === size && guestFoes.length === size && hostFoes.every((foe) => started.has(foe.id)),
    'the dense wave did not fully rise on both pages');
  check(hostFoes.every((foe) => !foe.copied) && guestFoes.every((foe) => foe.copied),
    'a guest spawned authoritative foes or a host foe became a copy');
  check(moved.length >= size / 2 && agreed.length === size, 'the host wave did not move or its copies diverged');

  if (experimental) {
    lines.push(`swarm: Bulwark on host only; batches held ${host.bodies}/${guest.bodies} bodies `
      + `and ${host.auras}/${guest.auras} elite auras`);
    check(host.bodies > 0 && guest.bodies > 0 && host.auras === 1 && guest.auras === 1,
      'a page did not populate both its body batch and elite aura batch');
    check(hostFoes.some((foe) => foe.rigless) && copies.get(fixture.probe)?.rigless
      && copies.get(fixture.guestKill)?.elite && copies.get(fixture.guestKill)?.rigless,
      'the fixture did not exercise rigless ordinary and elite copies');
  }

  await guestHit(pair, read, fixture.probe, settleFrames(pair), { experimental, canary, check, lines });

  const [beforeHost, beforeGuest] = await read();
  const guestKill = await pair.call(pair.guest, 'coopSwarmHit', { id: fixture.guestKill, freeze: false, aim: false });
  const hostKill = await pair.call(pair.host, 'coopSwarmHit', { id: fixture.hostKill, freeze: false, aim: false });
  await pair.run(settleFrames(pair));
  const [afterHost, afterGuest] = await read();
  for (const [label, before, after] of [['host', beforeHost, afterHost], ['guest', beforeGuest, afterGuest]]) {
    const kills = after.kills - before.kills, loot = after.loot - before.loot;
    lines.push(`swarm: ${label} recorded ${kills} kills and received ${loot} loot item(s)`);
    check(kills === 2 && loot === 1, `${label} did not record each kill once and receive only its own loot`);
    check(!standing(after).some((foe) => foe.id === fixture.hostKill || foe.id === fixture.guestKill),
      `${label} still showed a killed foe standing`);
  }
  check(!guestKill.alive && !hostKill.alive, 'a killing blow failed on the page that dealt it');
  if (pictures) lines.push(...await pair.picture(experimental ? 'swarm-bulwark' : 'swarm-js'));

  const clear = await pair.call(pair.host, 'coopSwarmClear');
  await pair.run(settleFrames(pair));
  const [endedHost, endedGuest] = await read();
  lines.push(`swarm: ${clear.killed} killed together, ${clear.notices} loot notifications; both screens cleared: `
    + `${endedHost.decision && endedGuest.decision}`);
  check(clear.killed === size - 2 && endedHost.kills === size && endedGuest.kills === size,
    'the mass kill did not count every foe once on both pages');
  check([endedHost, endedGuest].every((seen) => seen.phase === 'cleared' && seen.decision
    && seen.foes.every((foe) => !foe.alive)), 'the pages did not both arrive at the wave choice with no living foes');
  check(endedHost.loot - afterHost.loot === clear.killed + clear.waveRewards
    && endedGuest.loot - afterGuest.loot === clear.waveRewards, 'mass-kill loot or shared wave rewards were lost');
  check(clear.notices > 0 && (!experimental || clear.notices === 1), 'host loot notification batching failed');
  return problems;
}

/** Deals a nonlethal hit and freeze on the guest. The canary drops its damage packet at the lab link. */
async function guestHit(pair, read, id, frames, { experimental, canary, check, lines }) {
  const [before] = await read();
  const startLife = before.foes.find((foe) => foe.id === id)?.life;
  const way = pair.ways[1][0], carry = way.carry;
  let dropped = 0;
  if (canary) {
    way.carry = function (messages) {
      const forwarded = messages.filter(({ data }) => data.ch !== 'dmg');
      dropped += messages.length - forwarded.length;
      return carry.call(this, forwarded);
    };
  }

  let hit;
  try {
    hit = await pair.call(pair.guest, 'coopSwarmHit', { id, freeze: true, aim: experimental });
    await pair.run(frames);
  } finally {
    way.carry = carry;
  }
  const [host, guest] = await read();
  const target = host.foes.find((foe) => foe.id === id);
  const copy = guest.foes.find((foe) => foe.id === id);
  const damage = (startLife ?? NaN) - (target?.life ?? NaN);
  const counted = Math.abs(damage - hit.amount) <= 1 && target?.frozen && copy?.frozen;
  check(hit.alive && hit.amount > 0 && (!experimental || hit.shot), 'the guest could not hit its swarm copy');
  if (canary) {
    const caught = dropped > 0 && damage === 0 && !target?.frozen && !counted;
    lines.push(`swarm: dropped ${dropped} guest hit packet(s); `
      + `missing host damage and freeze ${caught ? 'caught' : 'unseen'}`);
    check(caught, 'the canary lost the guest hit without being detected');
  } else {
    lines.push(`swarm: guest hit ${hit.amount.toFixed(1)}, host took ${damage.toFixed(1)}; `
      + `freeze on both pages: ${!!counted}`);
    check(counted && Math.abs(copy.life - target.life) <= 1,
      'guest damage, health or freeze did not agree on both pages');
  }
}
