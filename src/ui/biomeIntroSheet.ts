// A battleground title and a continuous hold indicator, drawn directly by the UI kit.
import { Panel, everyLayer, layer } from './kit/panel';
import { OUTLINE } from './overlay/paint';

const LAYER = 60;
const GOLD = '#e3c693';
const words = { face: 'body', size: 17, color: '#fff2db', shadows: OUTLINE } as const;

/** Give back only the layers the scene took away. Pause can return them temporarily. */
export function introCard(name: string) {
  const hidden = new Set<Panel>();
  const root = new Panel(layer(LAYER), { position: 'absolute', inset: 0 }, {}, 'ui');
  const title = new Panel(root, { position: 'absolute', inset: ['auto', 0, '16%', 0],
    direction: 'column', alignItems: 'center', gap: 8 }, { opacity: 0 });
  const label = new Panel(title).say(name, {
    face: 'display', size: 27, spacing: 5, upper: true, color: '#fff0d2', shadows: OUTLINE,
  });
  const trim = new Panel(title, { direction: 'row', alignItems: 'center', gap: 9 });
  const rule = () => new Panel(trim, { width: 54, height: 1 }, { fill: GOLD, opacity: 0.7 });
  rule();
  new Panel(trim, { width: 6, height: 6 }, { fill: GOLD, radius: 3 });
  rule();

  const prompt = new Panel(root, { position: 'absolute', inset: ['auto', 30, 24, 'auto'],
    direction: 'row', alignItems: 'center', gap: 6, padding: [6, 12, 8, 12] },
    { fill: 'rgba(9,8,12,.62)', radius: 5, opacity: 0 });
  new Panel(prompt).say('Hold', words);
  const key = new Panel(prompt, { border: 1, padding: [0, 5] }, { border: GOLD, radius: 3 });
  new Panel(key).say('E', { ...words, weight: 700, color: GOLD });
  new Panel(prompt).say('to skip', words);
  const track = new Panel(prompt, { position: 'absolute', inset: ['auto', 8, 2, 8], height: 2 },
    { fill: 'rgba(233,211,173,.22)' });
  const fill = new Panel(track, { width: 0, height: 2 }, { fill: GOLD });

  function show(on: boolean): void {
    root.show(on);
    if (on) {
      for (const [z, panel] of everyLayer()) {
        // Keep the phone's turn notice above the scene.
        if (z !== LAYER && z < 200 && panel.seen) {
          hidden.add(panel);
          panel.show(false);
        }
      }
    } else {
      for (const panel of hidden) panel.show(true);
      hidden.clear();
    }
  }

  show(true);
  return {
    label, prompt, fill, show,
    frame(opacity: number, hint: number, share: number, touch: boolean) {
      title.look({ opacity });
      prompt.look({ opacity: hint });
      key.show(!touch);
      fill.style({ width: `${Math.round(share * 100)}%` });
    },
    close() {
      show(false);
      root.remove();
    },
  };
}
