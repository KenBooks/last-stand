// A private party on an actual deployed preview, separate storage and live relay links for every seat.
// Record the two Sun clients' compositor frames, including wall-clock gaps. Never inject a deal or a clock.
import { mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { launchBrowser, lowerProcesses, noCapture, useLocalTemp } from './browser.mjs';
import { OUT } from './paths.mjs';

const preview = 'https://pr-1468.ls.wellscoped.dev/?at=wordwatch-lab';
const out = join(OUT, 'wordwatchpreview');
const tags = ['Linden', 'Elowen', 'Hawthorn', 'Rowan', 'River', 'Maple', 'Alder', 'Robin'];
const views = ['reader', 'keeper'];

// Listen only to this temporary profile's game mix. The lab keeps Chrome muted.
function listen() {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (...args) {
    if (args[0] === this.context.destination && this.context instanceof AudioContext) {
      window.watchMix = this;
      AudioNode.prototype.connect = connect;
    }
    return connect.apply(this, args);
  };
}

async function record(page, i) {
  await page.evaluate(async () => {
    const source = window.watchMix;
    if (!source) throw Error('Game audio did not start');
    const ctx = source.context;
    if (ctx.state === 'suspended') await ctx.resume();
    const tap = ctx.createMediaStreamDestination();
    source.connect(tap);
    const capture = new MediaRecorder(tap.stream, { mimeType: 'audio/webm;codecs=opus' });
    const chunks = [];
    capture.ondataavailable = e => chunks.push(e.data);
    window.stopSound = () => new Promise(resolve => {
      capture.onstop = () => {
        source.disconnect(tap);
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(new Blob(chunks));
      };
      capture.stop();
    });
    capture.start();
  });
  const client = await page.context().newCDPSession(page), frames = [];
  client.on('Page.screencastFrame', ({ sessionId, data, metadata }) => {
    void client.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    frames.push({ t: metadata.timestamp * 1000, data: Buffer.from(data, 'base64') });
  });
  await client.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
  return async () => {
    await client.send('Page.stopScreencast');
    await client.detach();
    const audio = Buffer.from(await page.evaluate(() => window.stopSound()), 'base64');
    assert.ok(audio.length > 10000, 'Missing game mix');
    writeFileSync(join(out, views[i] + '.webm'), audio);
    assert.ok(frames.length >= 15, 'Missing live frames');
    return frames;
  };
}

async function encode(frames, first, end, name) {
  const file = join(out, name + '.mp4');
  const video = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', '24',
    '-vcodec', 'mjpeg', '-i', '-', '-i', join(out, name + '.webm'), '-c:a', 'aac', '-b:a', '128k',
    '-c:v', 'libx264', '-threads', '3', '-crf', '19', '-maxrate', '2300k', '-bufsize', '3500k', '-preset', 'veryfast',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'], windowsHide: true });
  const ended = once(video, 'exit');
  let i = 0;
  for (let t = first; t < end; t += 1000 / 24) {
    while (i + 1 < frames.length && frames[i + 1].t <= t) i++;
    if (!video.stdin.write(frames[i].data)) await once(video.stdin, 'drain');
  }
  video.stdin.end();
  assert.equal((await ended)[0], 0);
  console.log(file, frames.length, 'compositor frames', Math.round(end - first), 'ms');
}

const click = (page, name, index = 0) => page.evaluate(([name, i]) => {
  const b = document.querySelectorAll('#wordwatch .ww-' + name)[i];
  if (!b || b.disabled || b.closest('.hidden')) throw Error('Not available: ' + name + ' ' + i);
  b.click();
}, [name, index]);

const state = page => page.evaluate(() => {
  const el = s => document.querySelector('#wordwatch .ww-' + s);
  const playing = document.getElementById('wordwatch');
  const cards = [...document.querySelectorAll('#wordwatch .ww-card')];
  const game = window.__pr1468?.state();
  if (game) delete game.code;
  return { ...game, open: !!playing && !playing.classList.contains('hidden'),
    score: el('score')?.textContent, turn: el('turn')?.textContent, drinks: el('drinks')?.textContent,
    roles: el('roles')?.textContent, canDeal: el('go')?.textContent === 'Deal' && !el('go').classList.contains('hidden'),
    cards: cards.map(c => c.ariaLabel || ''), active: cards.filter(c => !c.disabled).length };
});

async function wait(pages, check, name, ms = 10000) {
  const limit = Date.now() + ms;
  let ready = 0;
  do {
    const all = await Promise.all(pages.map(state));
    const count = all.filter(s => s.ready).length;
    if (name === 'Preview open' && count > ready) {
      ready = count;
      console.log('Ready', ready, 'of', pages.length);
    }
    if (check(all)) { console.log(name, 'OK'); return all; }
    await pause(200);
  } while (Date.now() < limit);
  throw Error('Timed out at ' + name);
}

// Two real players render the scene. Six additional relay clients send normal
// guest messages and report seated poses, without booting six more GPU engines.
// Each connection measures its own deal. Never put a keeper's data on a reader.
function joinStools({ url, names, roles, spots }) {
  const room = new URL(url);
  if (room.hostname !== '127.0.0.1' || room.protocol !== 'ws:') throw Error('Local relay required');
  if (spots && new Set(spots.map(s => s.x.toFixed(1) + '/' + s.z.toFixed(1))).size !== 8) throw Error('Duplicate stool');
  window.stools ??= [];
  names.forEach((tag, i) => {
    const id = crypto.randomUUID().replaceAll('-', '').slice(0, 12);
    room.search = '?id=' + id;
    const ws = new WebSocket(room);
    const send = (ch, d, to) => ws.send(JSON.stringify({ ch, d, to }));
    const guest = { tag, role: roles[i], key: -1 };
    window.stools.push(guest);
    let hello, host, sitting = false, spot;
    ws.onmessage = event => {
      const { ch, d, from } = JSON.parse(event.data);
      if (ch === 'hello' && !d.host && !hello) {
        hello = { ...d, host: false, tag, slot: -1, col: '' };
        send('hello', hello);
      }
      if (ch === 'ctl' && d.t === 'welcome') {
        host = from;
        send('hello', { ...hello, slot: d.slot, col: d.col });
      }
      if (spots && ch === 'pl' && from === host && d.rm && d.sw === 1) {
        send('pl', { ...d, ...spot });
        if (!sitting) {
          send('ctl', { t: 'watchPlay', kind: 'sit', round: '' }, host);
          sitting = true;
        }
      }
      if (ch === 'ctl' && d.t === 'watchSeats' && d.seats) {
        const seat = d.seats.find(s => s.id === id);
        if (!seat) return;
        guest.chair = seat.chair;
        spot = spots[seat.chair];
        if (d.seats.length === 8 && !guest.claimed) {
          guest.claimed = true;
          send('ctl', { t: 'watchPlay', kind: 'claim', role: guest.role, round: '' }, host);
        }
      }
      if (ch === 'ctl' && d.t === 'watchBoard' && d.game.cards.length === 25) {
        guest.key = d.game.cards.filter(c => 'seal' in c).length;
      }
    };
  });
}

async function fullTable(reader, keeper, socketUrl) {
  const pages = [reader, keeper];
  await wait(pages, list => list.every(s => s.peers === 1), 'Initial party');
  await Promise.all(pages.map(p => p.evaluate(() => window.__pr1468.enter())));
  await wait(pages, list => list.every(s => s.here === 1), 'Initial party at table', 24000);
  for (const p of pages) await p.evaluate(() => window.__pr1468.sit());
  await wait(pages, list => list.every(s => s.seated && s.guided && s.score.includes('2 / 4')), 'First two seated', 16000);
  // Keep socket clients on a separate blank page at the local origin.
  const guests = await reader.context().newPage();
  const spots = await reader.evaluate(() => window.__pr1468.spots());
  await guests.route('**/wordwatch-guests', route => route.fulfill({ contentType: 'text/html', body: '<title>Wordwatch guests</title>' }));
  await guests.goto(new URL('/wordwatch-guests', reader.url()).href);
  await guests.evaluate(joinStools, { url: socketUrl, spots, names: tags.slice(2, 4), roles: [2, 3] });
  await wait(pages, list => list.every(s => s.score.includes('4 / 4')), 'Four stools');
  await click(reader, 'look');
  await pause(1800);
  await reader.screenshot({ path: join(out, 'four-room.png') });
  await click(reader, 'resume');
  await click(reader, 'limit', 4);
  await wait(pages, list => list.every(s => s.score.includes('4 / 8')), 'Host opens extra seats');
  await guests.evaluate(joinStools, { url: socketUrl, spots, names: tags.slice(4), roles: [1, 0, 2, 3] });
  await wait(pages, list => list.every(s => s.peers === 7 && s.here === 7 && s.score.includes('8 / 8')), 'Eight seated', 18000);
  await click(reader, 'role', 1);
  await click(keeper, 'role', 0);
  await wait([reader], ([s]) => s.canDeal, 'Two per role');
  await pause(850);
  await reader.screenshot({ path: join(out, 'eight-roles.png') });
  await click(reader, 'go');
  const deals = await wait(pages, list => list.every(s => s.cards.length === 25 && s.cards.every(Boolean)), 'Rendered deals');
  assert.deepEqual(deals.map(s => s.cards.filter(c => c.includes(',')).length), [0, 25]);
  await guests.waitForFunction(() => window.stools.every(g => g.key >= 0), null, { timeout: 8000 });
  const seats = await guests.evaluate(() => window.stools);
  assert.deepEqual(seats.map(s => s.chair).sort(), [2, 3, 4, 5, 6, 7]);
  assert.deepEqual(seats.map(s => s.key), [25, 0, 0, 25, 25, 0]);
  console.log('Eight private deals OK');
  await pause(2650);
  await reader.screenshot({ path: join(out, 'eight-board.png') });
  await click(reader, 'look');
  await pause(1350);
  await reader.screenshot({ path: join(out, 'eight-room.png') });
  await reader.mouse.move(576, 360);
  await reader.mouse.down();
  await reader.mouse.move(576, 462, { steps: 4 });
  await reader.mouse.up();
  await pause(700);
  await reader.screenshot({ path: join(out, 'eight-overhead.png') });
}

// Stage both portals against the same private relay. Three full clients play the
// fights. Five extra connections stay in the village to exercise the full picker.
async function battles(pages, socketUrl, errors) {
  const [host, guest, third] = pages;
  const shot = async (p, name) => {
    await pause(650);
    await p.screenshot({ path: join(out, name + '.png') });
  };
  const button = (p, selector) => p.evaluate(s => {
    const b = document.querySelector(s);
    if (!b || b.disabled || b.closest('.hidden')) throw Error('Unavailable ' + s);
    b.click();
  }, selector);
  const picker = async (p, biome) => {
    await p.evaluate(b => window.__pr1468.portal(b), biome);
    await pause(450);
    await button(p, '#btn-start');
    await p.waitForFunction(() => !document.querySelector('#expedition').classList.contains('hidden'), null, { timeout: 18000 });
  };
  await wait(pages, list => list.every(s => s.peers === 2), 'Three in the village');
  const guests = await host.context().newPage();
  await guests.route('**/wordwatch-guests', route => route.fulfill({ contentType: 'text/html', body: '<title>Village guests</title>' }));
  await guests.goto(new URL('/wordwatch-guests', host.url()).href);
  await guests.evaluate(joinStools, { url: socketUrl, names: tags.slice(3), roles: [], spots: null });
  await wait(pages, list => list.every(s => s.peers === 7), 'Eight village connections', 14000);
  await host.evaluate(() => window.__pr1468.camp(true));
  await pause(1450);
  await shot(host, 'village-eight');
  await host.evaluate(() => window.__pr1468.camp(false));
  await picker(host, 'forest');
  await shot(host, 'party-solo');
  await button(host, '.trail-all');
  await shot(host, 'party-four');
  assert.equal(await host.locator('.chosen.trail-member').count(), 4);
  await button(host, '.trail-solo');
  await pause(400);
  const point = s => host.evaluate(selector => window.__pr1468.point(selector), s);
  const a = await point('.remaining .trail-member'), b = await point('.departing .empty');
  await host.mouse.move(...a);
  await host.mouse.down();
  await host.mouse.move(...b, { steps: 10 });
  await shot(host, 'party-drag');
  await host.mouse.up();
  await shot(host, 'party-two');
  assert.equal(await host.locator('.chosen.trail-member').count(), 2, 'drag added a hero');
  await button(host, '.trail-go');
  await wait(pages, ([a,b,c]) => a.mode === 'run' && b.mode === 'run' && c.mode === 'menu', 'Two left for the forest', 18000);
  await picker(third, 'crypt');
  await shot(third, 'party-busy');
  assert.equal(await third.locator('.busy.trail-member:disabled').count(), 2);
  await button(third, '.trail-go');
  const fighting = await wait(pages, list => list.every(s => s.mode === 'run'), 'Independent Crypt departure', 18000);
  assert.deepEqual(fighting.map(s => s.biome), ['forest','forest','crypt']);
  assert.deepEqual(fighting.map(s => s.slots), [[0,1],[0,1],[0]]);
  await pause(4200);
  await Promise.all([shot(host, 'forest-party'), shot(third, 'crypt-solo')]);
  await third.evaluate(() => window.__pr1468.back());
  await wait(pages, ([a,b,c]) => a.mode === 'run' && b.mode === 'run' && c.mode === 'menu' && c.slots.length === 8, 'Solo return');
  await Promise.all([host, guest].map(p => p.evaluate(() => window.__pr1468.back())));
  await wait(pages, list => list.every(s => s.mode === 'menu' && s.slots.length === 8 && s.busy === 0), 'Village reunited');
  assert.deepEqual(errors, []);
}

export async function localTable(mode = 8) {
  const deadline = Date.now() + 109000;
  const { build, preview: serve } = await import('vite');
  const { startRelay } = await import('../../../server/relay/relay.mjs');
  process.env.BUILD_PREVIEW = '1';
  const config = { build: { outDir: join(out, 'eight-client'), emptyOutDir: false }, logLevel: 'error' };
  await build(config);
  const site = await serve({ ...config, preview: { host: '127.0.0.1', port: 0 } });
  try {
    const origin = 'http://127.0.0.1:' + site.httpServer.address().port;
    const relay = await startRelay({ port: 0, origins: origin, log: () => {} });
    try {
      return await liveGame(origin + '/?at=wordwatch-lab&bootPace=0&server=ws://127.0.0.1:' + relay.address().port, mode, deadline);
    } finally { relay.close(); }
  } finally { await site.close(); }
}

export async function liveGame(url = preview, size = 4, deadline = Date.now() + 117000) {
  mkdirSync(out, { recursive: true });
  useLocalTemp(out);
  const browser = await launchBrowser();
  const pages = [];
  const timer = setTimeout(() => { console.error('Preview time budget'); void browser.close(); }, deadline - Date.now());
  const sockets = new Set(), errors = [];
  let localRoom;
  let clips, first, end;
  try {
    for (let i = 0; i < (size === 8 ? 2 : size); i++) {
      const context = await browser.newContext({ viewport: size === 8 && i ? { width: 640, height: 400 } : i < 2 ? { width: 1152, height: 720 } : { width: 760, height: 480 } });
      await context.addCookies(Object.entries({ 'last-stand-class': ['mage','ranger','warrior','mage'][i % 4],
        'last-stand-biome': 'forest', 'last-stand-quality': size === 4 && i < 2 ? 'high' : 'low' }).map(([name, value]) => ({ name, value, url })));
      await context.addInitScript(noCapture);
      if (i < 2) await context.addInitScript(listen);
      // These are temporary test profiles. Decline slow-load reports rather than exposing a popup in the film.
      await context.addInitScript(() => localStorage.setItem('last-stand-perf-traces',
        JSON.stringify({ consent: 'off', refusals: 0, sent: [] })));
      const page = await context.newPage();
      page.on('pageerror', e => { errors.push(e.message); console.log('Page', i, e.message.slice(0, 180)); });
      page.on('websocket', ws => {
        if (ws.url().startsWith('ws://127.0.0.1:') && ws.url().includes('/room/')) localRoom = ws.url();
        if (ws.url().startsWith('wss://')) sockets.add(i);
      });
      pages.push(page);
    }
    const { FAMILIES } = await import('../../../src/data/wordwatch.ts');
    const [reader, keeper, moon, other] = pages;
    console.log('Booting isolated pages on', new URL(url).host);
    await Promise.all(pages.map(p => p.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })));
    await lowerProcesses(browser);
    await wait(pages, list => list.every(s => s.ready), 'Preview open', size === 8 ? deadline - Date.now() - 30000 : 68000);
    await Promise.all([reader, keeper].map(p => p.keyboard.press('Shift')));
    if (size === 3) {
      await reader.evaluate(() => window.__pr1468.camp(true));
      await pause(1100);
      await reader.evaluate(() => document.querySelector('.coop-size[data-max="8"]').click());
      await pause(500);
      await reader.screenshot({ path: join(out, 'village-create.png') });
      await reader.evaluate(() => window.__pr1468.camp(false));
    }
    await reader.evaluate(max => window.__pr1468.host(max), size === 3 ? 8 : 4);
    const code = await reader.evaluate(() => window.__pr1468.state().code);
    assert.ok(code, 'No private room');
    for (let i = 1; i < pages.length; i++) {
      await pages[i].evaluate(([room, name]) => window.__pr1468.join(room, name), [code, tags[i]]);
      await wait([pages[i]], ([s]) => s.status === 'joined', 'Joined ' + tags[i]);
    }
    if (size === 3) { await battles(pages, localRoom, errors); return 0; }
    if (size === 8) {
      await fullTable(reader, keeper, localRoom);
      assert.deepEqual(errors, []);
      return 0;
    }
    await wait(pages, list => list.every(s => s.peers === 3), 'All peers connected');
    assert.equal(sockets.size, 4);
    await Promise.all(pages.map(p => p.evaluate(() => window.__pr1468.enter())));
    await wait(pages, list => list.every(s => s.room === 'tavern' && s.here === 3), 'Four heroes inside', 25000);
    await reader.evaluate(() => window.__pr1468.sit());
    await Promise.all(pages.slice(1).map(p => p.evaluate(() => window.__pr1468.sit())));
    await wait(pages, list => list.every(s => s.score.includes('4 / 4')), 'Roster');
    await wait(pages, list => list.every(s => s.seated && s.guided), 'Four occupied stools', 12500);
    await Promise.all(pages.map(p => p.keyboard.down('w')));
    await pause(550);
    await Promise.all(pages.map(p => p.keyboard.up('w')));
    assert.ok((await Promise.all(pages.map(state))).every(s => s.seated && s.open), 'Movement interrupted game');
    const stop = await Promise.all([reader, keeper].map(record));
    first = Date.now();
    await pause(700);
    for (const [p, role] of [[keeper, 0], [reader, 1], [moon, 2], [other, 3]]) {
      await click(p, 'role', role);
      await pause(350);
    }
    await wait([reader], ([s]) => s.canDeal, 'Host plays as reader');
    await pause(900);
    await keeper.screenshot({ path: join(out, 'roles.png') });
    await click(reader, 'go');
    const hands = await wait(pages, list => list.every(s => s.cards.length === 25 && s.cards.every(Boolean)), 'Private deals');
    const seals = hands.map(s => s.cards.filter(c => c.includes(',')).length);
    console.log('Visible seals by seat', seals);
    assert.deepEqual(seals, [0, 25, 25, 0]);
    await pause(3000);
    for (const [i, p] of [reader, keeper].entries()) await p.screenshot({ path: join(out, views[i] + '.png') });
    for (const [giver, picker, side] of [[keeper, reader, 'Sun'], [moon, other, 'Moon']]) {
      const keys = (await state(giver)).cards;
      const options = keys.flatMap((c, index) => {
        if (!c.endsWith(', ' + side)) return [];
        const answer = c.split(',')[0];
        const family = FAMILIES.find(row => row.includes(answer));
        if (!family || keys.some(k => k.split(',')[0] === family[0].toLowerCase())) return [];
        const matches = keys.filter(k => family.includes(k.split(',')[0])).length;
        return [{ index, clue: family[0], matches }];
      }).sort((a, b) => a.matches - b.matches);
      const target = options[0]?.index ?? keys.findIndex(c => c.endsWith(', ' + side));
      assert.ok(target >= 0);
      const word = keys[target].split(',')[0];
      const clue = options[0]?.clue ?? (side === 'Sun' ? 'Daylight' : 'Midnight');
      await giver.evaluate(word => {
        const field = document.querySelector('#wordwatch .ww-word');
        field.value = word;
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }, clue);
      await pause(720);
      await click(giver, 'go');
      await wait([picker], ([s]) => s.active === (side === 'Sun' ? 25 : 24), side + ' clue ' + clue);
      await pause(1450);
      await click(picker, 'card', target);
      const scored = await wait(pages, list => list.every(s => s.score.includes(side + ' 1/8')
        && s.cards[target].endsWith(', revealed')), side + ' scores ' + word);
      for (const i of [0, 3]) assert.ok(scored[i].cards.every(c => !c.includes(',') || c.endsWith(', revealed')));
      await pause(460);
      await reader.screenshot({ path: join(out, 'tap-' + side + '.png') });
      await pause(990);
    }
    await click(reader, 'drinks');
    await pause(1300);
    await reader.screenshot({ path: join(out, 'drinks.png') });
    await click(reader, 'order', 1);
    await click(keeper, 'rules');
    await pause(1450);
    await keeper.screenshot({ path: join(out, 'rules.png') });
    await keeper.evaluate(() => document.querySelectorAll('#wordwatch .ww-tabs button')[1].click());
    await pause(1400);
    await click(keeper, 'back');
    await Promise.all([reader, keeper].map(p => click(p, 'angle')));
    await pause(1550);
    await reader.screenshot({ path: join(out, 'angle.png') });
    await Promise.all([reader, keeper].map(p => click(p, 'look')));
    await pause(800);
    await Promise.all([reader, keeper].map(async (p, i) => {
      await p.mouse.move(576, 360);
      await p.mouse.down();
      await p.mouse.move(i ? 770 : 864, 330, { steps: 18 });
      await p.mouse.up();
    }));
    await click(keeper, 'react');
    await pause(850);
    await keeper.screenshot({ path: join(out, 'emotes.png') });
    await keeper.evaluate(() => document.querySelectorAll('.table-emote')[1].click());
    assert.ok(await keeper.evaluate(() => document.querySelector('.ww-cover').classList.contains('hidden')), 'Emote started');
    await pause(1250);
    await reader.screenshot({ path: join(out, 'room.png') });
    await wait([reader], ([s]) => s.drinks === 'Drinking' || s.boost, 'Cider served', 22000);
    await pause(1100);
    await reader.screenshot({ path: join(out, 'sip.png') });
    await wait([reader], ([s]) => s.boost && s.seated, 'Finished cider', 9000);
    await click(reader, 'drinks');
    await pause(1100);
    await click(reader, 'back');
    await Promise.all([reader, keeper].map(p => click(p, 'resume')));
    await pause(1450);
    end = Date.now();
    clips = await Promise.all(stop.map(f => f()));
    console.log('Order:', (await state(reader)).drinks);
    await wait([reader], ([s]) => s.boost && s.seated, 'Brew consumed while seated', 23000);
    await click(reader, 'leave');
    assert.ok((await state(reader)).seated);
    await click(reader, 'end');
    await wait([keeper, moon, other], list => list.every(s => s.score.includes('seated')), 'Standing breaks deal');
    assert.deepEqual(errors, []);
  } catch (error) {
    await Promise.all(pages.map(async (p, i) => {
      const s = await state(p).catch(() => null);
      if (s) { delete s.cards; console.log(i, s); }
      await p.screenshot({ path: join(out, 'check-' + i + '.png'), timeout: 2500 }).catch(() => {});
    }));
    throw error;
  } finally {
    clearTimeout(timer);
    await browser.close();
    if (clips) for (const [i, frames] of clips.entries()) await encode(frames, first, end, views[i]);
  }
  return 0;
}
