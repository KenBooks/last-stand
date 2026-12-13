// A still of the hero in the space beside Settings. Keep the scene only
// while comparing colours. Neither the live player nor the guide's cached
// portraits are posed, dyed or replaced for this.
import { sceneApart } from '../core/renderer';
import { hairColour } from '../data/heroLooks';
import { headOfPreset } from '../entities/models/head';
import { modelSteps } from '../entities/models/index';
import { G } from '../state';
import type { Model } from '../types';
import { TOUCH } from './controlsSheet';
import { drawnNow, staged, SIZE, type Framed } from './guide/portraitDraw';
import { handedOver } from './guide/portraits';
import { now, reducedMotion } from './kit/motion';
import { onFrame, Panel } from './kit/panel';
import { drawnAt } from './kit/press';
import { TALLEST_SLOT } from './overlay/atlas';
import { uiScales } from './scale';

const STAY = 10;
const FADE = .32;
type Sitter = Framed & { model: Model };

function* prepare(): Generator<void, Sitter | undefined, undefined> {
  const { cls, heroLook, gear } = G.player;
  const model = yield* modelSteps(cls.model, headOfPreset(cls.model, heroLook.preset));
  let ready = false;
  try {
    yield;
    model.setHair?.(hairColour(heroLook.hair)?.rgb ?? null);
    model.setGear?.(gear);
    yield;
    // Face the cloth towards the viewer, clear of a raised shield.
    const { scene, camera } = staged(model, -.12);
    yield* handedOver(`hero:${cls.id}`, model.root);
    ready = true;
    return { model, scene, camera, center: true, fov: camera.fov };
  } finally {
    if (!ready) model.dispose();
  }
}

/** Frame a new pick once, reusing the staged model across picks. */
export function colourPreview(menu: HTMLElement, room: Panel): void {
  const settings = menu.querySelector('[data-pause-page="settings"]')!;
  const box = menu.querySelector('.pause-box')!;
  const picker = menu.querySelector('#hero-colour-settings')!;
  let panel: Panel | undefined;
  let building: ReturnType<typeof prepare> | undefined;
  let sitter: Sitter | undefined;
  let painted: string | null | undefined;
  let deadline = 0, fade = 0, tries = 0;
  let drawing = false;
  const here = () => !menu.classList.contains('hidden') && !menu.classList.contains('covered');
  const margin = () => TOUCH() ? 0 : (drawnAt(box)?.x ?? 0) / uiScales.ui;
  const show = () => {
    if (!here() || settings.classList.contains('off') || margin() < 150) return;
    deadline = now() + STAY;
    fade = 0;
    if (!panel) {
      panel = new Panel(room, { position: 'absolute' }, {}, 'ui').show(false);
      building = prepare();
    }
  };
  // A pick on the wheel commits on release. For a guest the colour
  // actually worn can arrive later with the host's reply.
  picker.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('.cc-swatch')) show();
  });
  picker.addEventListener('pointerup', (e) => {
    if (e.target instanceof Element && e.target.closest('.cc-disc')) show();
  });
  picker.addEventListener('change', show);

  function stop(): void {
    if (sceneApart.take === draw) sceneApart.take = null;
    building?.return(undefined);
    building = undefined;
    sitter?.model.dispose();
    sitter = undefined;
    panel?.remove();
    panel = undefined;
    drawing = false;
    tries = 0;
    painted = undefined;
  }

  const draw: NonNullable<typeof sceneApart.take> = (width, height, grade) => {
    const subject = sitter;
    if (!subject || !here() || settings.classList.contains('off')) return;
    const colour = G.player.colour;
    try {
      subject.model.dye?.apply(subject.model.root, colour);
      const shot = drawnNow(subject, width, height, grade);
      if (!shot) {
        if (++tries > 60) stop();
        return;
      }
      drawing = true;
      shot.then((canvas) => {
        if (subject !== sitter || !panel) return;
        drawing = false;
        tries = 0;
        if (colour !== G.player.colour || fade) return;
        painted = colour;
        deadline = now() + STAY;
        const side = Math.min(SIZE, Math.floor((TALLEST_SLOT - 8) / (G.renderer.getPixelRatio() * uiScales.ui)));
        panel.picture('pause-colour-' + colour, side, side, (c) => {
          c.save();
          c.scale(side / SIZE, side / SIZE);
          const glow = c.createRadialGradient(160, 145, 2, 160, 145, 145);
          glow.addColorStop(0, '#f8bd6360');
          glow.addColorStop(1, 'transparent');
          c.fillStyle = glow;
          c.fillRect(0, 0, SIZE, SIZE);
          c.drawImage(canvas, 0, 0);
          c.restore();
        }).show(true);
      }).catch(() => { if (subject === sitter) stop(); });
    } catch (error) {
      console.warn('Could not draw the colour preview', error);
      stop();
    }
  };

  onFrame(() => {
    if (!panel) return;
    const space = margin();
    if (!here() || space < 150) return stop();
    const time = now();
    if (!fade && (settings.classList.contains('off') || time >= deadline)) fade = time;
    if (fade && (painted === undefined || reducedMotion() || time - fade >= FADE)) return stop();
    const side = Math.min(space - 8, innerHeight / uiScales.ui * .65, 460);
    panel.style({ inset: [(innerHeight / uiScales.ui - side) / 2, 'auto', 'auto', (space - side) / 2],
      width: side, height: side });
    panel.look({ opacity: fade ? 1 - (time - fade) / FADE : 1 });
    if (fade || drawing) return;
    if (building) {
      // Use the same incremental mesh preparation as the Guide. Leave
      // the rest of each frame for input and drawing the menu.
      const start = performance.now();
      try {
        do {
          const step = building.next();
          if (step.done) {
            sitter = step.value;
            building = undefined;
            break;
          }
        } while (performance.now() - start < 2);
      } catch (error) {
        console.warn('Could not prepare the colour preview', error);
        stop();
      }
    }
    if (sitter && painted !== G.player.colour && !sceneApart.take) sceneApart.take = draw;
  });
}
