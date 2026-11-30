// The installed Chrome, started for a measure of its stalls (tools/stalls): on the machine's GPU, with a profile of
// its own made fresh each time (its shader caches empty, as a first visit's after an update), and killed with its
// whole process tree however the measure ends (a browser connected over CDP outlives `browser.close()`), its profile
// deleted after it.
import { chromium } from 'playwright-core';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';

/** where Chrome is installed, by platform, tried in order (CHROME_EXE comes first) */
const INSTALLED = {
  win32: [
    join(process.env.PROGRAMFILES ?? 'C:\\Program Files', 'Google\\Chrome\\Application\\chrome.exe'),
    join(process.env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)', 'Google\\Chrome\\Application\\chrome.exe'),
    join(process.env.LOCALAPPDATA ?? '', 'Google\\Chrome\\Application\\chrome.exe'),
  ],
  darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'],
  linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'],
};

/** how long Chrome is given to open its debugging port, and how often it's asked */
const CONNECT_TRIES = 80;
const CONNECT_WAIT_MS = 250;
/** a profile's files may be held a moment after the browser is killed: its deletion is tried again this often */
const REMOVE_TRIES = 5;
const REMOVE_WAIT_MS = 200;

/** The installed Chrome's path: CHROME_EXE, else the first of its usual places that exists. */
export function chromePath() {
  const candidates = [process.env.CHROME_EXE, ...(INSTALLED[process.platform] ?? [])].filter(Boolean);
  const found = candidates.find((path) => existsSync(path));
  if (!found) throw new Error(`stalls: no Chrome found (set CHROME_EXE); tried ${candidates.join(', ')}`);
  return found;
}

/** A free TCP port on this machine. */
function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

/**
 * The flags: the GPU through ANGLE (Direct3D 11 on Windows, as the reports' browsers draw), nothing asked of the
 * user, the window `width` by `height` (css px) on a screen scaled `scale`, and its sound muted: the game's music and
 * sounds still play (their cost is the page's), but out of no speaker (headless, the owner heard them). Nothing is
 * fetched in the background: the models, Safe Browsing's lists and the components Chrome fetches into a new profile
 * were 85 MB of its 120, each measure's, left behind where a sandboxed shell can't delete Chrome's files.
 * `gpuMemory` (MB), where given, is the compositor's budget for the page's tiles: a phone's Chrome has at most 256.
 */
/**
 * What a lent PC's job (Loaner, `LOANER_JOB` set) asks of a Chrome started by hand: no sandbox, as Playwright's
 * launches have (with it the installed Chrome died as it started, exit 0x80000003, and never opened its debugging
 * port: the sandbox makes a desktop of its own, which the job's account may not), and the job's proxy, its one way
 * out. None elsewhere.
 */
function inALentJob() {
  if (!process.env.LOANER_JOB) return [];
  const proxy = process.env.HTTPS_PROXY;
  return ['--no-sandbox', ...(proxy ? [`--proxy-server=${proxy}`] : [])];
}

function chromeArgs({ headed, profile, port, width, height, scale, autoplay, gpuMemory }) {
  const size = [`--window-size=${width},${height}`, `--force-device-scale-factor=${scale}`];
  const visible = headed ? size : ['--headless', ...size];
  const angle = process.platform === 'win32' ? ['--use-angle=d3d11'] : [];
  const memory = gpuMemory ? [`--force-gpu-mem-available-mb=${gpuMemory}`] : [];
  return [
    ...visible,
    ...angle,
    ...memory,
    ...inALentJob(),
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--no-first-run',
    '--no-default-browser-check',
    // (headless, Chrome's own default let a fresh profile play without a gesture: the desktop's is named)
    `--autoplay-policy=${autoplay === 'browser' ? 'document-user-activation-required' : 'no-user-gesture-required'}`,
    '--mute-audio',
    '--disable-background-networking',
    '--disable-component-update',
    `--user-data-dir=${profile}`,
    `--remote-debugging-port=${port}`,
    'about:blank',
  ];
}

/** Connects to the browser on `port`, waiting for it to open the port. */
async function connect(port) {
  for (let tries = 0; tries < CONNECT_TRIES; tries++) {
    try {
      return await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, CONNECT_WAIT_MS));
    }
  }
  throw new Error(`stalls: Chrome never opened its debugging port ${port}`);
}

/** how long a Chrome asked to close is given to (ms) */
const LEAVE_MS = 8000;

/** Resolves once `child` has ended, or after `most` ms. */
function exited(child, most) {
  return new Promise((done) => {
    if (child.exitCode !== null) done();
    child.once('exit', done);
    setTimeout(done, most);
  });
}

/** Kills `child` and every process it started (Chrome's GPU, renderer and utility processes), unless it has ended. */
function killTree(child) {
  if (child.exitCode !== null) return;
  if (process.platform !== 'win32') {
    child.kill('SIGKILL');
    return;
  }
  spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
}

/**
 * Deletes a profile once the browser that used it has let go of its files. Returns whether it could: from a sandboxed
 * shell, the files Chrome wrote may be its own to delete alone.
 */
async function removeProfile(profile) {
  for (let tries = 0; tries < REMOVE_TRIES; tries++) {
    try {
      rmSync(profile, { recursive: true, force: true });
      return true;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, REMOVE_WAIT_MS));
    }
  }
  return false;
}

/** Deletes a profile, or says it couldn't. */
async function removeOrWarn(profile) {
  if (await removeProfile(profile)) return;
  console.warn(`stalls: couldn't delete the profile ${profile} (no permission, or still in use): delete it by hand`);
}

/** Makes `page` a touch screen's where `touch` (CDP's touch emulation, kept across its loads): its pointer coarse
 *  and no hover, as the game reads a phone's (`src/ui/touch.ts`), and a mouse's presses sent as touches. */
export async function touchScreen(page, touch) {
  if (!touch) return;
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await session.send('Emulation.setEmitTouchEventsForMouse', { enabled: true, configuration: 'mobile' });
}

/** Slows `page`'s CPU `rate` times (CDP's throttling, kept across its loads: a phone's slower cores), unless
 *  `rate` is 1. Returns the way to set it again (1: at full speed), on the session that set it. */
export async function slowCpu(page, rate) {
  if (rate <= 1) return async () => {};
  const session = await page.context().newCDPSession(page);
  const setRate = (to) => session.send('Emulation.setCPUThrottlingRate', { rate: to });
  await setRate(rate);
  return setRate;
}

/**
 * Starts the installed Chrome with a fresh profile under `outDir` (headless unless `headed`, its screen scaled
 * `scale`) and connects to it. Sound may play without a gesture unless `autoplay` is 'browser': then the desktop's
 * policy holds, a gesture on the page or before its navigation needed (`--scenario autoplay`).
 * Returns the browser, its profile's folder and `close`, which kills its process tree and deletes its profile;
 * `leave` closes the browser as a player quits it, its caches written, and keeps the profile for a Chrome started
 * on it again (`kept`: that profile, not a fresh one).
 */
export async function startChrome({
  outDir, headed = false, width = 1536, height = 864, scale = 1, autoplay = 'always', gpuMemory = null, kept = null,
}) {
  const profile = kept ?? join(outDir, `profile-${Date.now()}`);
  mkdirSync(profile, { recursive: true });
  const port = await freePort();
  const args = chromeArgs({ headed, profile, port, width, height, scale, autoplay, gpuMemory });
  const child = spawn(chromePath(), args, { stdio: 'ignore' });
  const kill = () => killTree(child);
  process.once('exit', kill);
  try {
    const browser = await connect(port);
    return {
      browser,
      profile,
      async close() {
        // (its tree first: once the browser has closed itself, the processes it leaves are no longer under it)
        kill();
        await browser.close().catch(() => {});
        await removeOrWarn(profile);
      },
      async leave() {
        // (asked to close, so it writes its caches down; then whatever it left is killed)
        const session = await browser.newBrowserCDPSession();
        await session.send('Browser.close').catch(() => {});
        await exited(child, LEAVE_MS);
        kill();
        return profile;
      },
    };
  } catch (error) {
    kill();
    await removeOrWarn(profile);
    throw error;
  }
}
