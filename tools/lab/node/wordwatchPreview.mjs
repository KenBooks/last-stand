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

const url = 'https://pr-1468.ls.wellscoped.dev/?at=wordwatch-lab';
const out = join(OUT, 'wordwatchpreview');
const tags = ['Linden', 'Elowen', 'Hawthorn', 'Rowan'];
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
  do {
    const all = await Promise.all(pages.map(state));
    if (check(all)) { console.log(name, 'OK'); return all; }
    await pause(200);
  } while (Date.now() < limit);
  throw Error('Timed out at ' + name);
}

export async function liveGame() {
  mkdirSync(out, { recursive: true });
  useLocalTemp(out);
  const browser = await launchBrowser();
  const pages = [];
  const timer = setTimeout(() => { console.error('Live preview time budget'); void browser.close(); }, 117000);
  const sockets = new Set(), errors = [];
  let clips, first, end;
  try {
    for (let i = 0; i < 4; i++) {
      const context = await browser.newContext({ viewport: i < 2 ? { width: 1152, height: 720 } : { width: 760, height: 480 } });
      await context.addCookies(Object.entries({ 'last-stand-class': ['mage','ranger','warrior','mage'][i],
        'last-stand-biome': 'forest', 'last-stand-quality': i < 2 ? 'high' : 'low' }).map(([name, value]) => ({ name, value, url })));
      await context.addInitScript(noCapture);
      if (i < 2) await context.addInitScript(listen);
      // These are temporary test profiles. Decline slow-load reports rather than exposing a popup in the film.
      await context.addInitScript(() => localStorage.setItem('last-stand-perf-traces',
        JSON.stringify({ consent: 'off', refusals: 0, sent: [] })));
      const page = await context.newPage();
      page.on('pageerror', e => { errors.push(e.message); console.log('Page', i, e.message.slice(0, 180)); });
      page.on('websocket', ws => { if (ws.url().startsWith('wss://')) sockets.add(i); });
      pages.push(page);
    }
    const { FAMILIES } = await import('../../../src/data/wordwatch.ts');
    const [reader, keeper, moon, other] = pages;
    console.log('Booting four isolated pages on', new URL(url).host);
    await Promise.all(pages.map(p => p.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })));
    await lowerProcesses(browser);
    await wait(pages, list => list.every(s => s.ready), 'Preview open', 68000);
    await Promise.all([reader, keeper].map(p => p.keyboard.press('Shift')));
    await reader.evaluate(() => window.__pr1468.host());
    const code = await reader.evaluate(() => window.__pr1468.state().code);
    assert.ok(code, 'No private room');
    for (let i = 1; i < 4; i++) {
      await pages[i].evaluate(([room, name]) => window.__pr1468.join(room, name), [code, tags[i]]);
      await wait([pages[i]], ([s]) => s.status === 'joined', 'Joined ' + tags[i]);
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
    await click(reader, 'drinks');
    await pause(1250);
    await click(reader, 'order', 1);
    await pause(450);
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
      await pause(1450);
    }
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
      await p.mouse.move(i ? 770 : 410, 300, { steps: 18 });
      await p.mouse.up();
    }));
    await pause(1150);
    await reader.screenshot({ path: join(out, 'room.png') });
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
