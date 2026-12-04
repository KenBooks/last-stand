// `lab coop --scenarios inspect`: with a village object and a partner both in reach, E goes to the one the player aims
// at (page/coopInspect.ts, src/game/useAim.ts; from the owner's review of #1127: "In top down, mouse pointer wins. In
// 3rd or 1st person - either the direction of looking, or mouse again, if ALT is held"). In the village with a room
// open the host stands at the stash's chest as Kenneth's picture had it (he at its left, his partner right beside it on
// its right, both in reach), and in each view aims at the chest and then at the partner: from above the mouse on it,
// over the shoulder and through the eyes the view turned until it's under the crosshair, and over the shoulder looking
// at the chest, Alt's cursor moved onto the partner. Each time the prompt must name what's aimed at (the object's verb
// over it, or the Use button's "Inspect"), and E open it and nothing else. At the duels' rack, from above, the rack
// aimed at must keep E. Over the shoulder, with the look turned to where the two are aimed at alike and turned a few px
// either way each frame, what E goes to must not change. Away from every object, E by the guest must open the partner
// window still; and by the chest, a click on the guest from above. `--canary` keeps E the object's wherever the aim
// is, as #1127's first round had it: the partner aimed at from above must be found not inspected; and E traded at any
// better aim (no margin) must be found changing with the look between. `--pictures`: both screens at each stand before
// E and after it (out/coop/inspect-*.png).

/** the frames for each game's hero to stand where he's put and his copy to reach the other game */
const TOLD_FRAMES = 150;
/** the frames for a canary's hold to reach the prompt over what E uses */
const SETTLE_FRAMES = 15;
/** the frames the look is held between the two over the shoulder, where the aim is on both alike, and how far the
 *  view turns either way each frame (rad: some 7 px) */
const STEADY = { frames: 40, jitter: 0, turn: 0.005 };
/** how far off the crosshair a thing turned to may stand and still count as looked at (px across) */
const CENTRED_MOST = 12;
/**
 * The aims at a stand, each in a view: `spot` where both stand (`chest-sides`, Kenneth's picture of 3 Dec 2026: he at
 * the chest's left, Andrey right beside it on its right; an object's own stand, the partner beside him), `object` the
 * object there, `on` what's aimed at (the object or the partner), `alt` Alt's cursor moved onto it with the view on the
 * object.
 */
const CASES = [
  { spot: 'chest-sides', object: 'chest', view: 'top', on: 'object' },
  { spot: 'chest-sides', object: 'chest', view: 'top', on: 'partner' },
  { spot: 'chest-sides', object: 'chest', view: 'third', on: 'object' },
  { spot: 'chest-sides', object: 'chest', view: 'third', on: 'partner' },
  { spot: 'chest-sides', object: 'chest', view: 'first', on: 'object' },
  { spot: 'chest-sides', object: 'chest', view: 'first', on: 'partner' },
  { spot: 'chest-sides', object: 'chest', view: 'third', on: 'partner', alt: true },
  { spot: 'rack', object: 'rack', view: 'top', on: 'object' },
];
/** the case the canary is planted in: the partner aimed at from above, beside the chest */
const CANARY_CASE = CASES[1];

/** A case's name in the report and its pictures' names. */
function caseName(at, canary) {
  const how = at.alt ? `${at.view}, Alt's cursor` : at.view === 'top' ? 'top, the pointer' : `${at.view}, the look`;
  const on = at.on === 'object' ? at.object : 'the partner';
  return {
    text: `${at.spot}, ${how} on ${on}${canary ? ' (canary)' : ''}`,
    file: `inspect-${at.spot}-${at.view}${at.alt ? '-alt' : ''}-on-${at.on}${canary ? '-canary' : ''}`,
  };
}

/** Both heroes stood at `id`'s spots (an object's, 'chest-sides' or 'open'), the copies told to each other. Null: no
 *  spots. */
async function standAt(pair, callPage, id) {
  const [host, guest] = pair.pages;
  const spots = await callPage(host, 'coopInspectSpots', { id });
  if (!spots) return null;
  await callPage(host, 'coopInspectStand', { at: spots.host });
  await callPage(guest, 'coopInspectStand', { at: spots.guest });
  await pair.run(TOLD_FRAMES);
  return spots;
}

/** What E did, in a few words. */
function said(seen) {
  const opened = seen.inspect ? 'the partner window' : seen.opened ?? 'nothing';
  return `E opened ${opened}`;
}

/** What E would use before the press, in a few words. */
function before(seen) {
  const prompt = seen.object ? `, the prompt over ${seen.object} says "${seen.says}"` : '';
  const offer = seen.offer ? `, Use offers "${seen.offer}"` : '';
  const aimAt = seen.aimAt && `${Math.round(seen.aimAt.x)}, ${Math.round(seen.aimAt.y)}`;
  const aim = aimAt ? `aim at ${aimAt} (the object scored ${seen.objectAim}); ` : '';
  return `partner ${seen.partners.join(', ')} m off; ${aim}E goes to ${seen.target}${prompt}${offer}`;
}

/** E pressed on the host where both stand, pictured before and after with `pictures` as `<name>-prompt` and
 *  `<name>-pressed`: what E would use, and what it opened. */
async function pressE(pair, callPage, lines, { name, pictures }) {
  const host = pair.host;
  await pair.run(SETTLE_FRAMES);
  const seen = await callPage(host, 'coopInspectSeen');
  if (pictures) lines.push(`pictured ${(await pair.picture(`${name}-prompt`)).join(', ')}`);
  const after = await callPage(host, 'coopInspectPress');
  await pair.resync();
  if (pictures) lines.push(`pictured ${(await pair.picture(`${name}-pressed`)).join(', ')}`);
  await callPage(host, 'coopInspectPutAway');
  await pair.resync();
  return { seen, after };
}

/** The host's view cycled to `view` by V, the pair kept in step: whether it came to it. */
async function viewOf(pair, callPage, view) {
  const came = await callPage(pair.host, 'coopInspectView', { view });
  await pair.resync();
  return came;
}

/** The host's aim put on `on` at `object` (with `alt`, Alt's cursor), the pair kept in step: where it came to rest. */
async function aimAt(pair, callPage, { object, on, alt = false }) {
  const aimed = await callPage(pair.host, 'coopInspectAim', { id: object, on, alt });
  await pair.resync();
  return aimed;
}

/** Alt and the lock let go on the host, where an aim held them. */
async function letGo(pair, callPage) {
  await callPage(pair.host, 'coopInspectLetGo');
  await pair.resync();
}

/** What's wrong with E's target and what E opened, `at` aimed `on` what it was. */
function judged(at, name, aimed, seen, after) {
  const problems = [];
  if (!seen.partners.some((far) => far < 2.2)) problems.push(`the guest wasn't in reach of the host at ${name}`);
  if (Math.abs(aimed.off) > CENTRED_MOST) problems.push(`the view never came onto it at ${name} (${aimed.off} px off)`);
  if (at.on === 'object') {
    if (seen.target !== at.object) problems.push(`E went to ${seen.target} at ${name}`);
    if (seen.offer) problems.push(`Use offered "${seen.offer}" at ${name}`);
    if (after.inspect) problems.push(`E at ${name} inspected the partner`);
    if (after.opened !== at.object) problems.push(`E at ${name} never opened ${at.object}`);
  } else {
    if (seen.target !== 'partner') problems.push(`E went to ${seen.target} at ${name}`);
    if (!seen.offer?.startsWith('Inspect')) problems.push(`Use offered no Inspect at ${name}`);
    if (!after.inspect) problems.push(`E at ${name} never inspected the partner`);
    if (after.opened) problems.push(`E at ${name} opened ${after.opened}`);
  }
  return problems.map((problem) => `inspect: ${problem}`);
}

/** Case `at`: both stood, the view taken, the aim put on what it names and E pressed. What went wrong, its line added
 *  to `lines`. */
async function aimedCase(pair, callPage, lines, at, { canary = false, pictures }) {
  const name = caseName(at, canary);
  if (!await standAt(pair, callPage, at.spot)) return [`inspect: no spots at ${name.text}`];
  if (!await viewOf(pair, callPage, at.view)) return [`inspect: V never came to the ${at.view} view at ${name.text}`];
  await callPage(pair.host, 'coopInspectHold', { on: canary });
  try {
    const aimed = await aimAt(pair, callPage, at);
    const { seen, after } = await pressE(pair, callPage, lines, { name: name.file, pictures });
    const looked = at.view !== 'top' && !at.alt;
    const put = aimed.at ? ` (put at ${aimed.at.x}, ${aimed.at.y})` : '';
    const off = looked ? ` (${Math.round(aimed.off)} px off the crosshair)` : put;
    lines.push(`${name.text}${off}: ${before(seen)}; ${said(after)}`);
    return judged(at, name.text, aimed, seen, after);
  } finally {
    if (at.alt) await letGo(pair, callPage);
    await callPage(pair.host, 'coopInspectHold', { on: false });
  }
}

/** Over the shoulder, the look turned between the chest and the partner to where the game's aim is on both alike, then
 *  a little either way each frame: what E goes to must stay. */
async function steadyBetween(pair, callPage, lines, { canary = false } = {}) {
  if (!await standAt(pair, callPage, 'chest-sides')) return ['inspect: no spots for the look between'];
  if (!await viewOf(pair, callPage, 'third')) return ['inspect: V never came to the third view for the look between'];
  await aimAt(pair, callPage, { object: 'chest', on: 'between' });
  const steady = await callPage(pair.host, 'coopInspectSteady', { ...STEADY, loose: canary });
  await pair.resync();
  lines.push(`${canary ? '(canary) ' : ''}over the shoulder, the look where the chest and the partner are aimed at `
    + `alike, turned ${STEADY.turn} rad either way `
    + `each frame for `
    + `${STEADY.frames} frames: E went to ${steady.targets.join(', ')}, ${steady.changes} changes`);
  return steady.changes > 0 ? [`inspect: E's target changed ${steady.changes} times with the look between`] : [];
}

/** Away from every object, the guest beside: E must inspect him. */
async function inTheOpen(pair, callPage, lines, { pictures }) {
  if (!await standAt(pair, callPage, 'open')) return ['inspect: no spot away from every object'];
  if (!await viewOf(pair, callPage, 'top')) return ['inspect: V never came to the top view away from objects'];
  const { seen, after } = await pressE(pair, callPage, lines, { name: 'inspect-open', pictures });
  lines.push(`away from every object: ${before(seen)}; ${said(after)}`);
  const problems = [];
  if (seen.inReach) problems.push('an object was in reach of the open spot');
  if (!seen.offer?.startsWith('Inspect')) problems.push('Use offered no Inspect away from every object');
  if (!after.inspect) problems.push('E by the partner away from every object never inspected him');
  return problems.map((problem) => `inspect: ${problem}`);
}

/** By the chest, the guest clicked from above: the partner window must open. */
async function clickedAtObject(pair, callPage, lines, { pictures }) {
  if (!await standAt(pair, callPage, 'chest')) return ['inspect: no spots at the stash'];
  if (!await viewOf(pair, callPage, 'top')) return ['inspect: V never came to the top view to click'];
  const click = await callPage(pair.host, 'coopInspectClick');
  await pair.resync();
  if (pictures) lines.push(`pictured ${(await pair.picture('inspect-clicked')).join(', ')}`);
  await callPage(pair.host, 'coopInspectPutAway');
  await pair.resync();
  const what = click.after.inspect ? 'the partner window' : click.after.opened ?? 'nothing';
  lines.push(`the stash, the guest clicked in the ${click.view} view: ${what} opened`);
  if (!click.onScreen) return ['inspect: the guest wasn\'t on the host\'s screen to click'];
  return click.after.inspect ? [] : ['inspect: a click on the partner by the stash never inspected him'];
}

/**
 * Plays it on `pair` (in a room, in the village). Returns the problems found, its lines added to `lines`.
 */
export async function inspectOrUse(pair, callPage, lines, { canary, pictures }) {
  const problems = [];
  for (const at of CASES) problems.push(...await aimedCase(pair, callPage, lines, at, { pictures }));
  problems.push(...await steadyBetween(pair, callPage, lines));
  problems.push(...await inTheOpen(pair, callPage, lines, { pictures }));
  problems.push(...await clickedAtObject(pair, callPage, lines, { pictures }));
  if (!canary) return problems;
  const planted = await aimedCase(pair, callPage, lines, CANARY_CASE, { canary: true, pictures });
  const caught = planted.length > 0;
  lines.push(`canary: the object keeping E with the pointer on the partner ${caught ? 'caught' : 'went unseen'}`);
  if (!caught) problems.push('inspect: canary: the object keeping E from the aimed partner went unseen');
  const flickered = (await steadyBetween(pair, callPage, lines, { canary: true })).length > 0;
  lines.push(`canary: E traded at any better aim ${flickered ? 'caught' : 'went unseen'}`);
  if (!flickered) problems.push('inspect: canary: E traded at any better aim went unseen');
  return problems;
}
