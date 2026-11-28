// `lab friends`: co-op's friends end to end (#676, part 2), three games against a saves service and a co-op relay of
// the lab's own (server/saves, server/relay, started on localhost for the page's origin), every step the pages' own
// clicks and typing. The command's page is Brannoch, two partners' pages Ysolde and Pell; each makes a cloud save
// account with its own passkey (a virtual authenticator in its browser), then:
//   Ysolde types Brannoch's friend code and sends a request: Brannoch's tab shows it (its badge too) and Ysolde isn't
//     his friend until he accepts it from its row; then both list each other. Pell asks Brannoch, accepted.
//   Brannoch opens a private room, friends allowed: Ysolde's list shows him online in it with Join, which takes her in.
//   From the room, Brannoch invites Pell: Pell's game shows the invite's toast, whose Join takes him in.
//   All leave; Brannoch opens a private room kept from friends: Ysolde's list shows him in a room with no Join.
// `--canary` starts the saves service with the faults it must catch: a request counted as a friendship before it's
// accepted, and a room kept from friends shown to them; and each page lays a room's cards out as they were before
// Victor's review of #700 (a narrow card's class name run on over the stats' labels), which the text check of each
// picture must find; and the friends' rows' button slots sized by what they hold and the note's and the badge's room
// let go, which the columns' check and the shift's must find. Pictures of each step in `out/friends/<screen>/`, each
// checked for text over other text and for the lists' columns.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { labError } from './errors.mjs';
import { OUT } from './paths.mjs';
import { startSavesService } from './savesService.mjs';

/** how long a step is given to come about (ms of the browser's own time: the services' answers come in it) */
const STEP_MS = 30000;
/** how often a waited-for step is read again (ms), and the game frames run between reads */
const READ_MS = 400;
const FRAMES_A_READ = 2;
/** the relay holds a dropped peer this long here (ms) */
const GRACE_MS = 400;
/** how long a picture waits for the dialog's fade in to end (ms of the browser's clock) */
const FADE_MS = 500;
/** the third player's name tag: as long as a tag may be (`TAG_MAX`, 16), so every row's columns are checked against a
 *  long name too (from Victor on the rows' alignment) */
const PELL = 'Pellinore Ashval';
const NAMES = ['Brannoch', 'Ysolde', PELL];
const ROOM = { kind: 'private', name: 'Crypt run', password: '', max: 4 };
/** the virtual passkey each page's browser has (as `lab cloud`'s devices: cloudDevice.mjs) */
const AUTHENTICATOR = {
  protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true,
  automaticPresenceSimulation: true,
};

/** One of the games: its page, its player's name, and its calls into page/friends.ts and page/rooms.ts. */
class Game {
  constructor(page, name) {
    this.page = page;
    this.name = name;
  }

  async call(fn, args = {}) {
    const module = fn.startsWith('rooms') ? 'rooms' : fn.startsWith('inspect') ? 'friendsInspect' : 'friends';
    try {
      return await this.page.evaluate(async ([module, fn, args]) => {
        const page = await import(`/tools/lab/page/${module}.ts`);
        return page[fn](window.__lab, args);
      }, [module, fn, args]);
    } catch (error) {
      throw labError(`friends: ${this.name}: ${fn}: ${error.message}`);
    }
  }

  state() {
    return this.call('friendsState');
  }
}

/** The run's findings: lines, problems, and the canary's faults seen. */
class Findings {
  constructor(canary) {
    this.canary = canary;
    this.lines = [];
    this.problems = [];
    this.faultsSeen = new Set();
    /** the pictures whose text was checked */
    this.checked = new Set();
  }

  say(line) {
    this.lines.push(line);
  }

  /** `problem` noted unless `fine`; with a canary, a problem of one of its faults is the fault seen. */
  expect(fine, problem, fault = null) {
    if (fine) return;
    if (this.canary && fault) this.faultsSeen.add(fault);
    else this.problems.push(`friends: ${problem}`);
  }
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Every game read, frames run and the friends asked for between reads, until `done(...states)`; throws saying `what`
 *  if it never comes. Returns the last states. */
async function until(games, done, what) {
  const start = Date.now();
  for (;;) {
    const states = await Promise.all(games.map((game) => game.state()));
    if (done(...states)) return states;
    if (Date.now() - start > STEP_MS) {
      const said = states.map((s, i) => `${games[i].name}: ${s.session}${s.open ? ', dialog open' : ''}, invites ${
        s.invites.join(', ') || 'none'}, rows ${
        s.rows.map((r) => `${r.section}/${r.name}[${r.acts.join(',')}]`).join(' ') || 'none'}${s.note ? `, "${s.note}"` : ''}`);
      throw labError(`friends: ${what} (${said.join('; ')})`);
    }
    await pause(READ_MS);
    await Promise.all(games.map(async (game) => {
      await game.call('roomsStep', { frames: FRAMES_A_READ });
      await game.call('friendsRefresh');
    }));
  }
}

/** the frames the engine takes to lay out a dialog rendered afresh, before what it draws is read */
const LAYOUT_FRAMES = 3;

/** Where `game`'s Friends tab's parts stand once the engine has laid out its last render: read at once, the tabs a
 *  render had just made were where the frame before had them. */
async function laidOut(game) {
  await game.call('roomsStep', { frames: LAYOUT_FRAMES });
  return game.call('friendsLayout');
}

/** Nothing on the Friends tab moved as a request came and went (Victor: "avoiding layout shift is one of key
 *  concepts behind good UX"): the asked one's tabs as its badge came, the asker's own code's line as its note did. */
async function nothingShifted(asked, asker, askedBefore, askerBefore, found) {
  const [askedAfter, askerAfter] = [await laidOut(asked), await laidOut(asker)];
  const tabsMoved = askedBefore.tabs.some((left, i) => Math.abs(left - askedAfter.tabs[i]) > 0.5);
  const lineMoved = Math.abs(askerBefore.meTop - askerAfter.meTop) > 0.5;
  found.say(`as the request came: ${asked.name}'s tabs ${tabsMoved ? 'moved' : 'stayed'}, `
    + `${asker.name}'s own code ${lineMoved ? `moved ${(askerAfter.meTop - askerBefore.meTop).toFixed(1)} px` : 'stayed'}`);
  found.expect(!tabsMoved, `${asked.name}'s tabs moved as the Friends tab's count came`, 'layoutShift');
  found.expect(!lineMoved, `${asker.name}'s own code's line moved as the request's note came`, 'layoutShift');
}

/** A row of `state` by its section and name. */
const rowOf = (state, section, name) => state.rows.find((r) => r.section === section && r.name === name);

/** A picture of a game's screen, as the player sees it, kept under `dir`, and its text checked: none drawn over other
 *  text in a room's cards, the friends' rows or the invite's banner (`textOverlap` the canary's fault). */
async function picture(game, dir, name, found) {
  await game.call('roomsStep', { frames: 3 });
  await pause(FADE_MS);
  const over = await game.call('friendsTextOver', { where: `${game.name}'s ${name}` });
  if (over.length) found.say(`text over text: ${over.join('; ')}`);
  for (const problem of over) found.expect(false, problem, 'textOverlap');
  const loose = await game.call('friendsColumns', { where: `${game.name}'s ${name}` });
  if (loose.length) found.say(`columns apart: ${loose.join('; ')}`);
  for (const problem of loose) found.expect(false, problem, 'columns');
  found.checked.add(name);
  const cdp = await game.page.context().newCDPSession(game.page);
  try {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(dir, `${name}.png`), Buffer.from(data, 'base64'));
  } finally {
    await cdp.detach();
  }
}

/** `page` given the virtual passkey and put on `screen`, through the DevTools protocol (the session kept open: what
 *  it sets lasts as long as it does). */
async function prepare(page, screen) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: AUTHENTICATOR });
  if (screen) {
    await cdp.send('Emulation.setDeviceMetricsOverride',
      { width: screen.width, height: screen.height, deviceScaleFactor: screen.ratio, mobile: false });
  }
  page.once('close', () => cdp.detach().catch(() => {}));
}

/** Each game pointed at the services, its name tag kept, signed up: their friend codes by name. */
async function signUpAll(games, relayUrl, savesUrl) {
  const codes = {};
  for (const game of games) {
    await game.call('friendsUse', { server: relayUrl.replace(/^http/, 'ws'), saves: savesUrl, tag: game.name });
    codes[game.name] = await game.call('friendsSignUp');
    if (!/^[0-9A-Z]{8}$/.test(codes[game.name])) throw labError(`friends: ${game.name} has no friend code after signing up`);
  }
  return codes;
}

/** keys the game takes in the village (walk, the bag, the map, use), typed into the field first: none may reach it */
const HOTKEYS = 'WASDIME';

/** The friends asked for again, as every 8 s with the tab open, so the dialog is written afresh, and a frame run. */
async function rendered(game) {
  await game.call('friendsRefresh');
  await game.call('roomsStep', { frames: 2 });
}

/** `game`'s friend code field read after `what`: it must hold `want` (`focused`: and keep the focus). A field emptied
 *  is the canary's fault. */
async function fieldHolds(game, found, what, want, focused) {
  const typing = await game.call('friendsTyping');
  found.say(`${what}: the field holds "${typing.value}"${typing.focused ? ', focused' : ''}`);
  found.expect(typing.value === want, `${what}, the friend code field holds "${typing.value}", not "${want}"`, 'typedLost');
  if (focused) found.expect(typing.focused, `${what}, the friend code field lost the focus`, 'typedLost');
  return typing;
}

/**
 * `game` types `code` into the Friends tab's field with the browser's own keyboard, a player's way (from play: what was
 * typed there "deletes itself"): the village's keys first, which the game mustn't hear, then half the code, the dialog
 * written afresh, a click away and back, the dialog written afresh again, the rest typed, and Enter. The field must
 * keep its text and focus through it all, and empty once the request is sent.
 */
async function typeCode(game, code, found, dir) {
  const shown = `${code.slice(0, 4)}-${code.slice(4)}`;
  await game.call('friendsClickCode', { select: true });
  await game.page.keyboard.type(HOTKEYS);
  const hotkeys = await fieldHolds(game, found, 'the village\'s keys typed', HOTKEYS, true);
  await game.call('roomsStep', { frames: 3 });
  const after = await game.call('friendsTyping');
  const heard = [...hotkeys.keysHeard, ...after.opened];
  found.say(`the game heard of them: ${heard.join(', ') || 'nothing'}`);
  found.expect(!heard.length, `keys typed in the friend code field reached the game: ${heard.join(', ')}`);
  await game.call('friendsClickCode', { select: true });
  await game.page.keyboard.type(shown.slice(0, 5));
  await rendered(game);
  await fieldHolds(game, found, 'half typed and the dialog written afresh', shown.slice(0, 5), true);
  await game.call('friendsClickAside');
  await rendered(game);
  await fieldHolds(game, found, 'clicked away and written afresh', shown.slice(0, 5), false);
  if (found.canary) {
    // (the fault seen: taken out, and the field's text put back so the run goes on)
    await game.call('friendsUnplantTypedLost');
    await game.call('friendsClickCode', { select: true });
    await game.page.keyboard.type(shown.slice(0, 5));
  } else {
    await game.call('friendsClickCode');
  }
  await game.page.keyboard.type(shown.slice(5));
  await rendered(game);
  const typed = await fieldHolds(game, found, 'the rest typed and written afresh', shown, true);
  if (typed.value !== shown) {
    // (sent as it stands, the request would only be refused: the run stops here, saying what the field lost)
    throw labError(`friends: ${game.name}'s typed code was lost (${found.problems.join('; ')})`);
  }
  await picture(game, dir, '1b-code-typed', found);
  await game.page.keyboard.press('Enter');
  const [sent] = await until([game], (state) => state.note.startsWith('Request sent'),
    `${game.name}'s Enter never sent the request`);
  await fieldHolds(game, found, 'sent by Enter', '', false);
  found.say(`sent by Enter: "${sent.note}"`);
  await picture(game, dir, '1c-request-sent', found);
}

/** `game` asks by `code` on touch: the field tapped by a finger, the code put in as a phone's keyboard puts it, the
 *  dialog written afresh, and Send request tapped. */
async function tapCode(game, code, found) {
  const shown = `${code.slice(0, 4)}-${code.slice(4)}`;
  await game.call('friendsTapCode', { text: shown });
  await rendered(game);
  await fieldHolds(game, found, 'tapped, typed by a phone\'s keyboard and written afresh', shown, true);
  await game.call('friendsTapSend');
  await until([game], (state) => state.note.startsWith('Request sent'), `${game.name}'s tapped Send request sent nothing`);
  await fieldHolds(game, found, 'sent by a tap', '', false);
}

/** Ysolde asks Brannoch by his code; he sees it and accepts it; Pell asks too and is accepted. */
async function befriend(games, codes, found, dir) {
  const [brannoch, ysolde, pell] = games;
  for (const game of games) await game.call('friendsOpenTab');
  await picture(brannoch, dir, '1-friends', found);
  const [askedBefore, askingBefore] = [await laidOut(brannoch), await laidOut(ysolde)];
  await typeCode(ysolde, codes.Brannoch, found, dir);
  const [asked, asking] = await until([brannoch, ysolde], (b) => rowOf(b, 'Requests', 'Ysolde'),
    'Brannoch never saw Ysolde\'s request');
  found.say(`Ysolde asked by code: Brannoch's tab shows her request (badge ${asked.badge}); her note "${asking.note}"`);
  found.expect(asked.badge === 1, `Brannoch's Friends tab's badge says ${asked.badge} with a request waiting`);
  found.expect(Boolean(rowOf(asking, 'Sent', 'Brannoch')), 'Ysolde\'s tab doesn\'t list her request as sent');
  const early = asking.service.some((f) => f.name === 'Brannoch');
  found.expect(!early, 'Ysolde lists Brannoch as a friend before he accepted', 'oneWay');
  await nothingShifted(brannoch, ysolde, askedBefore, askingBefore, found);
  await picture(brannoch, dir, '2-request', found);
  await brannoch.call('friendsAct', { name: 'Ysolde', act: 'accept' });
  await until([brannoch, ysolde], (b, y) => rowOf(b, 'Online', 'Ysolde') && rowOf(y, 'Online', 'Brannoch'),
    'Brannoch and Ysolde never listed each other online');
  found.say('accepted: both list each other, online');
  await tapCode(pell, codes.Brannoch, found);
  await until([brannoch], (b) => rowOf(b, 'Requests', PELL), 'Brannoch never saw Pell\'s request');
  await brannoch.call('friendsAct', { name: PELL, act: 'accept' });
  await until([brannoch, pell], (b, p) => rowOf(b, 'Online', PELL) && rowOf(p, 'Online', 'Brannoch'),
    'Brannoch and Pell never listed each other');
  found.say('Pell asked and was accepted');
  // (Pell and Ysolde become friends in the room, from the inspect window: `befriendInRoom`)
}

/** Brannoch opens a private room for friends; Ysolde sees it in her list and joins from it. */
async function joinFromList(games, found, dir) {
  const [brannoch, ysolde] = games;
  await brannoch.call('friendsRoomTick', { on: true });
  await brannoch.call('roomsCreate', { tag: 'Brannoch', ...ROOM });
  const [hosting] = await until([brannoch], (b) => b.session === 'hosting' && b.roomCode, 'Brannoch\'s room never opened');
  const code = hosting.roomCode;
  const [seen] = await until([ysolde], (y) => rowOf(y, 'Online', 'Brannoch')?.acts.includes('join'),
    'Ysolde\'s list never showed Brannoch\'s room with Join');
  const row = rowOf(seen, 'Online', 'Brannoch');
  found.say(`Brannoch hosting ${code}: Ysolde's list says "${row.line}"`);
  found.expect(/In a room/.test(row.line), `Ysolde's list says "${row.line}" of Brannoch in a room`);
  await picture(ysolde, dir, '3-friend-in-room', found);
  await ysolde.call('friendsAct', { name: 'Brannoch', act: 'join' });
  await until([brannoch, ysolde], (b, y) => y.session === 'joined' && y.roomCode === code && b.partners === 1,
    'Ysolde never joined Brannoch\'s room from her list');
  found.say('Ysolde joined from her list');
  return code;
}

/** From the room, Brannoch invites Pell; Pell's toast shows it, and its Join takes him in. */
async function inviteToRoom(games, code, found, dir) {
  const [brannoch, , pell] = games;
  const [inRoom] = await until([brannoch], (b) => rowOf(b, 'Invite friends', PELL), 'the room never offered to invite Pell');
  found.say(`the room's invite list: ${inRoom.rows.filter((r) => r.section === 'Invite friends').map((r) => r.name).join(', ')}`);
  await picture(brannoch, dir, '4-room-invite', found);
  // (Pell out in the village: with Play together open the invite waits in its Friends tab, not a toast)
  await pell.call('friendsClose');
  await brannoch.call('friendsAct', { name: PELL, act: 'invite' });
  await until([pell], (p) => p.invites.includes('Brannoch'), 'the service never held Brannoch\'s invite for Pell');
  const [invited] = await until([pell], (p) => p.toast !== '', 'Pell\'s game held the invite and never showed it');
  found.say(`Pell's toast: "${invited.toast}"`);
  found.expect(/Brannoch/.test(invited.toast), `Pell's invite doesn't name Brannoch: "${invited.toast}"`);
  await picture(pell, dir, '5-invite', found);
  await pell.call('friendsToastJoin');
  await until([brannoch, pell], (b, p) => p.session === 'joined' && p.roomCode === code && b.partners === 2,
    'Pell never joined from the invite');
  found.say('Pell joined from the invite: three in the room');
  await picture(brannoch, dir, '6-party', found);
}

/**
 * In the room, Pell walks up to Ysolde, inspects her by E (her gear as her look says it) and asks to be friends from
 * the window; her game shows the ask, and its Accept makes them friends both ways (from play: "possible to add as a
 * friend while in a party, currently no way (need to leave the room)"). The canary has her answer Not now first, which
 * must leave them no friends, then Pell asks again and she accepts, so the lists after it hold the same rows.
 * Returns whether they became friends (main has no window to ask from).
 */
async function befriendInRoom(games, found, dir) {
  const [, ysolde, pell] = games;
  for (const game of games) await game.call('friendsClose');
  const seen = await pell.call('inspectPartner', { name: 'Ysolde' });
  const matched = seen.shown.length === seen.worn.length && seen.shown.every((name, slot) => name === seen.worn[slot]);
  const worn = seen.worn.filter(Boolean).length;
  found.say(`Pell's E by Ysolde: the window ${seen.open ? `up for "${seen.title}"` : 'never opened'}, `
    + `${worn} items she wears ${matched ? 'each in its slot' : 'not as she wears them'}; `
    + `its buttons ${seen.friend}${seen.friendOn ? '' : ' (off)'} and Trade${seen.tradeOn ? '' : ' (off)'}`);
  found.expect(seen.open && seen.title === 'Ysolde', 'Pell\'s E beside Ysolde opened no inspect window of her');
  found.expect(matched, 'the inspect window doesn\'t show what Ysolde wears, slot by slot');
  found.expect(seen.friendOn && seen.friend === 'Add friend', `the window's friend button says "${seen.friend}", off`);
  found.expect(seen.tradeOn, 'the window\'s Trade is off in the lobby');
  // (on main the window is none: what's left can't be asked)
  if (!seen.open) return false;
  await picture(pell, dir, '6b-inspect', found);
  if (found.canary) await refusedFirst(ysolde, pell, found);
  await pell.call('inspectAddFriend');
  const [asked] = await until([ysolde], (y) => y.befriendAsk !== '', 'Ysolde\'s game never showed Pell\'s ask');
  found.say(`Ysolde's ask: "${asked.befriendAsk}"`);
  await picture(ysolde, dir, '6c-befriend-ask', found);
  await ysolde.call('inspectAnswer', { yes: true });
  const bothWays = (y, p) => y.service.some((f) => f.name === PELL) && p.service.some((f) => f.name === 'Ysolde');
  await until([ysolde, pell], bothWays, 'Pell and Ysolde never became friends from the inspect window');
  found.say('accepted: Pell and Ysolde friends both ways, asked in the room');
  await pell.call('inspectClose');
  return true;
}

/** The canary's Not now: Pell asks, Ysolde refuses, and they must not be friends (`askRefused` caught). Pell's
 *  window is opened on her again for the ask that follows. */
async function refusedFirst(ysolde, pell, found) {
  await pell.call('inspectAddFriend');
  await until([ysolde], (y) => y.befriendAsk !== '', 'Ysolde\'s game never showed Pell\'s first ask');
  await ysolde.call('inspectAnswer', { yes: false });
  await until([ysolde], (y) => y.befriendAsk === '', 'Ysolde\'s ask never went with her Not now');
  const [y, p] = [await ysolde.state(), await pell.state()];
  const friends = y.service.some((f) => f.name === PELL) || p.service.some((f) => f.name === 'Ysolde');
  found.say(`Ysolde's Not now: ${friends ? 'friends all the same' : 'no friends'}`);
  if (!friends) found.faultsSeen.add('askRefused');
  await pell.call('inspectClose');
  await pell.call('inspectPartner', { name: 'Ysolde' });
}

/** Everyone out; Brannoch opens a room kept from friends: Ysolde sees him in a room, with no Join. */
async function hiddenRoom(games, code, found, dir, befriended) {
  const [brannoch, ysolde, pell] = games;
  for (const game of [pell, ysolde, brannoch]) await game.call('roomsLeave');
  await until(games, (...states) => states.every((s) => s.session === 'off'), 'the room was never left');
  await brannoch.call('friendsRoomTick', { on: false });
  await brannoch.call('roomsCreate', { tag: 'Brannoch', ...ROOM, name: 'Just us' });
  await until([brannoch], (b) => b.session === 'hosting' && b.roomCode, 'the hidden room never opened');
  await ysolde.call('friendsOpenTab');
  const [seen] = await until([ysolde], (y) => {
    const friend = y.service.find((f) => f.name === 'Brannoch');
    return friend?.busy || (friend?.room && friend.room !== code);
  }, 'Ysolde never heard Brannoch was in another room');
  const row = rowOf(seen, 'Online', 'Brannoch');
  found.say(`a room kept from friends: Ysolde's list says "${row?.line}"${row?.acts.includes('join') ? ' with Join' : ''}`);
  // (her list now holds rows with other buttons, Brannoch's Remove alone and Pell's Invite and Remove: the picture
  // whose columns most need checking)
  const pellOut = (y) => rowOf(y, 'Online', PELL)?.acts.includes('invite');
  // (friends only where they became friends in the room: main's two never did)
  if (befriended) await until([ysolde], pellOut, 'Ysolde never saw Pell out of the room');
  await picture(ysolde, dir, '7-friends-mixed', found);
  found.expect(!row?.acts.includes('join') && !seen.service.find((f) => f.name === 'Brannoch').room,
    'a room kept from friends is shown to them with its code', 'hiddenRooms');
  await brannoch.call('roomsLeave');
}

/**
 * Runs `lab friends` on `side`: its page and two partners' against services of the lab's own. Returns the report.
 */
export async function runFriends(side, { canary = false } = {}) {
  const { startRelay } = await import('../../../server/relay/relay.mjs');
  const origin = new URL(side.url).origin;
  const faults = canary ? { oneWay: true, hiddenRooms: true } : {};
  const relayServer = await startRelay({ port: 0, origins: origin, grace: GRACE_MS, log: () => {} });
  const relayUrl = `http://127.0.0.1:${relayServer.address().port}`;
  const saves = await startSavesService(origin, faults);
  const screen = await side.page.evaluate(() => ({ width: innerWidth, height: innerHeight, ratio: devicePixelRatio }));
  const dir = join(OUT, 'friends', `${screen.width}x${screen.height}`);
  mkdirSync(dir, { recursive: true });
  const found = new Findings(canary);
  try {
    await prepare(side.page, null);
    const partners = [await side.openPartner(side.heroClass), await side.openPartner(side.heroClass)];
    for (const partner of partners) await prepare(partner, screen);
    const games = [new Game(side.page, NAMES[0]), new Game(partners[0], NAMES[1]), new Game(partners[1], NAMES[2])];
    const codes = await signUpAll(games, relayUrl, saves.url);
    if (canary) {
      for (const game of games) {
        await game.call('friendsPlantOverlap');
        await game.call('friendsPlantShifts');
      }
      await games[1].call('friendsPlantTypedLost');
    }
    found.say(`signed up: ${games.map((g) => g.name).join(', ')}, each with a friend code`);
    await befriend(games, codes, found, dir);
    const code = await joinFromList(games, found, dir);
    await inviteToRoom(games, code, found, dir);
    const befriended = await befriendInRoom(games, found, dir);
    await hiddenRoom(games, code, found, dir, befriended);
    if (canary) {
      for (const fault of ['oneWay', 'hiddenRooms', 'textOverlap', 'columns', 'layoutShift', 'askRefused', 'typedLost']) {
        const seen = found.faultsSeen.has(fault);
        found.say(`canary: ${fault} ${seen ? 'caught' : 'went unseen'}`);
        if (!seen) found.problems.push(`friends: the canary's ${fault} went unseen`);
      }
    }
    found.say(`pictures: ${dir}`);
    return { text: found.lines.join('\n'), problems: found.problems };
  } finally {
    await side.closePartner();
    await new Promise((resolve) => relayServer.close(resolve));
    await saves.close();
  }
}
