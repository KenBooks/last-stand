// Real-time Ranger takes. The lab places the hero before recording, then gives the game its animation loop back.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { NOTICE, YARD, yardToWorld } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import { holdHour } from '../../../src/game/clock';
import { setTraceConsent } from '../../../src/perf/consent';
import { cameraYaw, cameraZoom, faceCamera, setZoom, viewMode } from '../../../src/core/renderer';

type Point = { x: number; y: number };
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function centre(selector: string): Point {
  const rect = document.querySelector(selector)?.getBoundingClientRect();
  if (!rect?.width || !rect.height) throw Error('hidden ' + selector);
  const point = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  if (!document.elementFromPoint(point.x, point.y)?.closest(selector)) throw Error('covered ' + selector);
  return point;
}

// A screencast omits the OS pointer. Show only trusted input received by the tab, never a prescribed path.
function showInputs(events: string[]) {
  const fingers = new Map<number, HTMLElement>();
  const start = performance.now();
  const log = (text: string) => events.push(`${Math.round(performance.now() - start)} ms  ${text}`);
  function mark(event: PointerEvent) {
    if (!event.isTrusted) return;
    const mouse = event.pointerType === 'mouse';
    const id = mouse ? -1 : event.pointerId;
    if (!mouse) fingers.get(-1)?.remove();
    const dot = fingers.get(id) ?? document.createElement('span');
    fingers.set(id, dot);
    if (!dot.isConnected) document.body.append(dot);
    const radius = mouse ? (event.buttons ? 23 : 14) : 29;
    const colour = mouse ? '#ffda82' : '#8cf5ff';
    dot.style.cssText = `position:fixed;pointer-events:none;z-index:2147483647;left:0;top:0;
      transform:translate(${event.clientX - radius}px,${event.clientY - radius}px);
      width:${radius * 2}px;height:${radius * 2}px;border:3px solid ${colour};border-radius:50%;
      box-shadow:0 0 0 1px #000,0 1px 6px #000;background:${event.buttons ? colour + '55' : 'transparent'}`;
    if (event.type !== 'pointermove') {
      const target = event.target as Element;
      const name = target.closest('#pause .pb-title') ? '#pause .pb-title' : target.id || target.tagName;
      log(`${event.pointerType} ${event.type} ${id} ${event.clientX},${event.clientY} ${name}`);
    }
    if (!mouse && !event.buttons) {
      fingers.delete(id);
      dot.animate([{ opacity: 1 }, { opacity: 0 }], 320).finished.then(() => dot.remove());
    }
  }
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) {
    window.addEventListener(type, mark, true);
  }
  for (const type of ['keydown', 'keyup'] as const) {
    window.addEventListener(type, event => {
      if (!event.isTrusted || event.repeat) return;
      log(type + ' ' + event.code);
      if (type === 'keyup') {
        document.getElementById('lab-key-' + event.code)?.remove();
        return;
      }
      const badge = document.createElement('span');
      badge.id = 'lab-key-' + event.code;
      badge.textContent = event.key.toUpperCase();
      badge.style.cssText = 'position:fixed;left:4%;bottom:10%;font:bold 26px Georgia;color:#ffda82;'
        + 'border:2px solid;padding:8px 15px;background:#17120de6;z-index:2147483647;pointer-events:none';
      document.body.append(badge);
    }, true);
  }
}

async function drag(lab: Lab, from: Point, dx: number, dy: number, duration: number) {
  await lab.touchDown(from);
  await wait(170);
  const start = performance.now();
  for (;;) {
    const share = Math.min(1, (performance.now() - start + 20) / duration);
    await lab.touchMove({ x: from.x + dx * share, y: from.y + dy * share });
    if (share === 1) break;
    await wait(10);
  }
  await wait(240);
  await lab.touchUp();
  await wait(430);
}

async function gesture(lab: Lab, twist: boolean) {
  function point(sign: number, fraction: number) {
    const angle = twist ? fraction * 1.15 : 0;
    const radius = twist ? 256 : 130 + 175 * fraction;
    return {
      x: innerWidth / 2 + sign * radius * Math.cos(angle),
      y: innerHeight * 0.46 + sign * radius * Math.sin(angle),
    };
  }
  await lab.touchDown(point(-1, 0), 0);
  await lab.touchDown(point(1, 0), 1);
  await wait(200);
  const start = performance.now();
  for (;;) {
    const share = Math.min(1, (performance.now() - start + 45) / 1560);
    await lab.touchMove(point(-1, share), 0);
    await lab.touchMove(point(1, share), 1);
    if (share === 1) break;
  }
  await wait(220);
  await lab.touchUp(1);
  await lab.touchUp(0);
  await wait(480);
}

function damage() {
  return G.enemies.reduce((sum, foe) => sum + (foe.meter?.burst.total ?? 0), 0);
}

/** Live tab, starting in the village. Only the recording's initial camera and location are staged. */
export async function readyFilm(lab: Lab, take: string) {
  setTraceConsent('off');
  holdHour(13);
  const board = take === 'board';
  const [x, z] = board ? [NOTICE.x + 0.4, NOTICE.z + 1.5] : yardToWorld(0, -2.3);
  const facing = board ? NOTICE.facing + Math.PI : YARD.turn;
  lab.player.place(new lab.THREE.Vector3(x, groundHeight(x, z), z), facing);
  faceCamera(facing);
  setZoom(take === 'camera' ? 1.0 : 0.39);
  lab.drawing = true;
  const clock = window.__labClock;
  clock.mode = 'real';
  for (const callback of clock.queue.splice(0)) requestAnimationFrame(callback);
  await wait(1400);
  for (let frame = 0; frame < 10; frame++) await clock.realFrame();
  if (take === 'camera') {
    await lab.press('Escape');
    for (let frame = 0; frame < 30 && !G.paused; frame++) await clock.realFrame();
    await wait(350);
    await lab.tap(centre('#pause .pb-title'));
    await wait(400);
  }
}

/** Perform and verify a continuous take using browser input. Keep the raw readings with the video. */
export async function playFilm(lab: Lab, take: string, before: boolean) {
  const events: string[] = [];
  const problems: string[] = [];
  const check = (ok: boolean, message: string) => {
    events.push(message);
    if (!ok) problems.push(message);
  };
  showInputs(events);
  const hero = lab.player;
  const draw = async () => {
    const start = performance.now();
    while (!hero.drawnFull && performance.now() - start < 3500) await wait(40);
    await wait(450);
    check(hero.drawnFull, 'full draw ' + hero.drawnFull);
  };
  const title = '#pause .pb-title';
  const key = async (code: string, delay = 500) => {
    await lab.press(code);
    await wait(delay);
  };
  const mouse = async (selector: string) => {
    await lab.click(centre(selector));
    await wait(490);
  };
  const finger = async (selector: string) => {
    await lab.tap(centre(selector));
    await wait(490);
  };
  const walk = async (code: string) => {
    const from = hero.pos.clone();
    await lab.keyDown(code);
    await wait(460);
    await lab.keyUp(code);
    await wait(300);
    const metres = hero.pos.distanceTo(from);
    check(metres > 0.5, 'walk ' + metres.toFixed(2) + ' m');
  };
  await wait(410);
  if (take === 'switch' || take === 'board') {
    const board = take === 'board';
    if (!board) await walk('KeyD');
    await key(board ? 'KeyE' : 'Escape');
    const panel = board ? '#help' : '#pause';
    const heading = board ? '#help .sm-title' : title;
    if (!board) await mouse('[data-pause-tab="controls"]');
    await wait(750);
    await finger(heading);
    const touch = !!document.querySelector(panel + ' .thumb-guide');
    check(touch !== before && document.body.classList.contains('touch'), 'touch guide ' + touch);
    await wait(1500);
    await mouse(heading);
    check(!!document.querySelector(panel + ' .kb'), 'keyboard restored');
    await wait(780);
    await mouse(board ? '#btn-help-close' : '#btn-resume');
    await walk('KeyA');
  }
  if (take === 'combat') {
    await key('Escape');
    await wait(2100);
    await mouse('#btn-resume');
    const dummy = G.enemies.find(foe => foe.meter && foe.pos.distanceTo(hero.pos) < 8)!;
    const screen = dummy.pos.clone().project(G.camera);
    const aim = { x: (1 + screen.x) * innerWidth / 2, y: (1 - screen.y) * innerHeight / 2 };
    await lab.mouseTo(aim);
    await wait(300);
    await lab.mouseDown(aim);
    await draw();
    await lab.mouseUp(aim);
    await wait(1250);
    check(damage() > 0, 'dummy damage ' + damage());
    await lab.keyDown('Digit3');
    await wait(450);
    check(hero.aiming?.key === '3', 'preview ' + hero.aiming?.skill.def.name);
    const start = performance.now();
    for (;;) {
      const share = Math.min(1, (performance.now() - start + 30) / 1400);
      await lab.mouseTo({ x: aim.x + share * 495, y: aim.y + share * 135 });
      if (share === 1) break;
      await wait(10);
    }
    await wait(410);
    await lab.keyUp('Digit3');
    await wait(1250);
    const cooldown = hero.cooldownLeft('hedgeward');
    check(!hero.aiming && cooldown > 0, 'release cooldown ' + cooldown);
  }
  if (take === 'rebind') {
    await key('KeyI');
    await mouse('#loadout-bar .slot:first-child');
    await mouse('#spellbook .slot:nth-child(5)');
    const name = hero.skillAt('mouse0')?.def.name;
    await mouse('#lo-toggle');
    await key('KeyI');
    await key('Escape');
    await finger(title);
    const text = document.querySelector('#pause .thumb-attack')?.textContent ?? '';
    check(name === 'Hedgeward' && text.includes(name) && text.includes('aim'), 'rebound ' + text.trim());
    await wait(1500);
    await mouse('#btn-resume');
    await key('KeyI');
    await mouse('#lo-toggle');
    await mouse('#btn-lo-reset');
    check(hero.skillAt('mouse0')?.def.name === 'Nockshot', 'restored ' + hero.skillAt('mouse0')?.def.name);
    await wait(550);
  }
  if (take === 'camera') {
    await wait(1150);
    await finger('#btn-resume');
    const from = hero.pos.clone();
    await drag(lab, { x: 300, y: 760 }, 70, -20, 370);
    const metres = hero.pos.distanceTo(from);
    check(metres > 0.5, 'stick ' + metres.toFixed(2) + ' m');
    await lab.touchDown(centre('#touch-skills .tk-mouse0'));
    await draw();
    await lab.touchUp();
    await wait(1040);
    check(damage() > 0, 'touch damage ' + damage());
    const zoom = cameraZoom();
    await gesture(lab, false);
    check(Math.abs(cameraZoom() - zoom) > 0.12, `zoom ${zoom} to ${cameraZoom()}`);
    const yaw = cameraYaw();
    await gesture(lab, true);
    check(Math.abs(cameraYaw() - yaw) > 0.4, `twist ${yaw} to ${cameraYaw()}`);
    await finger('#btn-view');
    await wait(780);
    const close = cameraYaw();
    await drag(lab, { x: 1160, y: 470 }, 340, -24, 570);
    const moved = Math.abs(cameraYaw() - close) > 0.2;
    check(viewMode() === 'third' && moved, `${viewMode()} drag ${close} to ${cameraYaw()}`);
  }
  await wait(640);
  window.__labClock.mode = 'manual';
  return { events, problems };
}
